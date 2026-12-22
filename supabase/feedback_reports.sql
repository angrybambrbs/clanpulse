-- ClanPulse · обратная связь + уведомления модерации + phone-push через Discord webhook.
-- Таблица может принимать отправки без входа; контакт необязателен.

create extension if not exists pg_net;

create table if not exists public.feedback_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  kind text not null default 'bug' check (kind in ('bug', 'suggestion', 'question', 'other')),
  message text not null check (char_length(trim(message)) between 3 and 4000),
  contact text check (contact is null or char_length(contact) <= 200),
  page_url text check (page_url is null or char_length(page_url) <= 1000),
  user_agent text check (user_agent is null or char_length(user_agent) <= 300),
  status text not null default 'new' check (status in ('new', 'in_progress', 'done', 'rejected')),
  discord_notified boolean not null default false,
  discord_delivery text,
  admin_note text check (admin_note is null or char_length(admin_note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists feedback_reports_created_idx on public.feedback_reports (created_at desc);
create index if not exists feedback_reports_status_idx on public.feedback_reports (status, created_at desc);
create index if not exists feedback_reports_user_idx on public.feedback_reports (user_id, created_at desc);

alter table public.feedback_reports enable row level security;

drop policy if exists "anyone can submit feedback" on public.feedback_reports;
create policy "anyone can submit feedback" on public.feedback_reports
  for insert to anon, authenticated
  with check (user_id is null or user_id = auth.uid());

drop policy if exists "authors read own feedback" on public.feedback_reports;
create policy "authors read own feedback" on public.feedback_reports
  for select to authenticated
  using (user_id = auth.uid() or public.is_platform_admin());

drop policy if exists "platform admins update feedback" on public.feedback_reports;
create policy "platform admins update feedback" on public.feedback_reports
  for update to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());

drop policy if exists "platform admins delete feedback" on public.feedback_reports;
create policy "platform admins delete feedback" on public.feedback_reports
  for delete to authenticated using (public.is_platform_admin());

grant insert on public.feedback_reports to anon, authenticated;
grant select, insert, update, delete on public.feedback_reports to authenticated;

create or replace function public.touch_feedback_reports_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists feedback_reports_touch_updated_at on public.feedback_reports;
create trigger feedback_reports_touch_updated_at
  before update on public.feedback_reports
  for each row execute function public.touch_feedback_reports_updated_at();

-- Расширяем существующий check-constraint сохраняя все прежние типы.
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type = any (array[
    'application'::text, 'dm'::text, 'rsvp'::text, 'verification'::text,
    'digest'::text, 'mention'::text, 'like'::text, 'pin'::text,
    'event_reminder'::text, 'quest'::text,
    'feedback'::text, 'report'::text
  ]));

create or replace function public.notify_feedback_report()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  admin_id uuid;
  kind_label text;
  short_message text;
  discord_url text;
  discord_text text;
begin
  kind_label := case new.kind
    when 'bug' then 'Баг'
    when 'suggestion' then 'Предложение'
    when 'question' then 'Вопрос'
    else 'Другое'
  end;
  short_message := left(regexp_replace(coalesce(new.message, ''), '[[:space:]]+', ' ', 'g'), 240);

  -- Сайтовое уведомление каждому модератору/платформенному админу.
  for admin_id in select pa.user_id from public.platform_admins pa loop
    insert into public.notifications (user_id, type, title, body, href, actor_id)
    values (
      admin_id,
      'feedback',
      'Новая обратная связь: ' || kind_label,
      short_message || case when coalesce(new.page_url, '') <> '' then ' · ' || new.page_url else '' end,
      'admin',
      new.user_id
    );
  end loop;

  -- Phone push без сервера ClanPulse: Discord webhook → Discord Mobile.
  -- Секрет (URL webhook) хранится только в Supabase Vault: discord_feedback_webhook.
  begin
    select ds.decrypted_secret into discord_url
    from vault.decrypted_secrets ds
    where ds.name = 'discord_feedback_webhook'
    limit 1;

    if discord_url is not null and trim(discord_url) <> '' then
      discord_text := '🛠 **Новая обратная связь ClanPulse**\n' ||
        'Тип: **' || kind_label || '**\n' ||
        'От: ' || coalesce(nullif(trim(coalesce(new.contact, '')), ''), 'без контакта') || '\n' ||
        'Страница: ' || coalesce(nullif(trim(coalesce(new.page_url, '')), ''), 'не указана') || '\n\n' ||
        left(coalesce(new.message, ''), 1200);
      perform net.http_post(
        url := trim(discord_url),
        body := jsonb_build_object(
          'username', 'ClanPulse Feedback',
          'content', discord_text,
          'allowed_mentions', jsonb_build_object('parse', jsonb_build_array())
        ),
        headers := jsonb_build_object('Content-Type', 'application/json'),
        timeout_milliseconds := 5000
      );
    end if;
  exception when others then
    raise warning 'feedback discord webhook failed: %', sqlerrm;
  end;

  return new;
end;
$$;

drop trigger if exists feedback_report_notify on public.feedback_reports;
create trigger feedback_report_notify
  after insert on public.feedback_reports
  for each row execute function public.notify_feedback_report();

revoke all on function public.notify_feedback_report() from public;
revoke all on function public.notify_feedback_report() from anon;
revoke all on function public.notify_feedback_report() from authenticated;

-- Anti-spam guard for feedback reports.
create or replace function public.guard_feedback_report()
returns trigger language plpgsql security definer set search_path = public as $$
declare recent_count int; last_at timestamptz;
begin
  if new.user_id is not null then
    select count(*), max(created_at) into recent_count, last_at
    from public.feedback_reports
    where user_id = new.user_id and created_at > now() - interval '10 minutes';
    if recent_count >= 3 then
      raise exception 'Слишком много сообщений. Подожди немного и попробуй снова.';
    end if;
    if last_at is not null and last_at > now() - interval '30 seconds' then
      raise exception 'Сообщение уже отправлено. Подожди 30 секунд перед следующим.';
    end if;
  else
    select count(*) into recent_count
    from public.feedback_reports
    where user_id is null and created_at > now() - interval '10 minutes';
    if recent_count >= 10 then
      raise exception 'Слишком много сообщений. Подожди немного и попробуй снова.';
    end if;
  end if;
  if exists (
    select 1 from public.feedback_reports
    where coalesce(user_id::text,'anon') = coalesce(new.user_id::text,'anon')
      and lower(trim(message)) = lower(trim(new.message))
      and created_at > now() - interval '30 minutes'
  ) then
    raise exception 'Такое сообщение уже отправлялось недавно.';
  end if;
  return new;
end; $$;

drop trigger if exists feedback_report_guard on public.feedback_reports;
create trigger feedback_report_guard
  before insert on public.feedback_reports
  for each row execute function public.guard_feedback_report();

revoke all on function public.guard_feedback_report() from public;
revoke all on function public.guard_feedback_report() from anon;
revoke all on function public.guard_feedback_report() from authenticated;
