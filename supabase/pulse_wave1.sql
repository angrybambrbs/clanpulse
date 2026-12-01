-- ClanPulse Wave 1: «Пульс клана» + сборы на ивенты с check-in.
-- Применить один раз в Supabase → SQL Editor. Повторный запуск безопасен.

-- ── 1. Очки активности ──────────────────────────────────────────────────────
create table if not exists public.activity_events (
  id uuid primary key default gen_random_uuid(),
  clan_id uuid not null references public.clans(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('match','win','rsvp','checkin','tactic','chat','recruit','manual')),
  points numeric(8,2) not null default 0 check (points >= 0),
  ref_id text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists activity_events_clan_created_idx on public.activity_events (clan_id, created_at desc);
create index if not exists activity_events_clan_user_created_idx on public.activity_events (clan_id, user_id, created_at desc);
create unique index if not exists activity_events_dedup_idx
  on public.activity_events (clan_id, user_id, kind, ref_id)
  where ref_id is not null;
alter table public.activity_events enable row level security;

drop policy if exists activity_events_select on public.activity_events;
create policy activity_events_select on public.activity_events for select to authenticated
  using (public.is_clan_member(clan_id));

-- Запись — только через SECURITY DEFINER-функции/триггеры и service_role.
grant select on public.activity_events to authenticated;
grant select, insert, update, delete on public.activity_events to service_role;

-- Внутренняя функция начисления. Клиентам не выдаётся: очки считает сервер.
create or replace function public.record_activity(
  p_clan uuid,
  p_user uuid,
  p_kind text,
  p_ref text default null,
  p_points numeric default null,
  p_meta jsonb default '{}'::jsonb
)
returns numeric
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_points numeric := 0;
  v_today numeric := 0;
begin
  if p_clan is null or p_user is null then return 0; end if;

  v_points := coalesce(p_points, case p_kind
    when 'match' then 5
    when 'win' then 10
    when 'rsvp' then 2
    when 'checkin' then 10
    when 'tactic' then 5
    when 'chat' then 0.5
    when 'recruit' then 20
    else 0
  end);

  if v_points <= 0 then return 0; end if;

  -- Анти-накрутка чата: не больше 10 очков в сутки.
  if p_kind = 'chat' then
    select coalesce(sum(points), 0) into v_today
      from public.activity_events
      where clan_id = p_clan and user_id = p_user and kind = 'chat'
        and created_at >= date_trunc('day', now());
    if v_today >= 10 then return 0; end if;
    v_points := least(v_points, 10 - v_today);
  end if;

  insert into public.activity_events (clan_id, user_id, kind, points, ref_id, meta)
  values (p_clan, p_user, p_kind, v_points, nullif(p_ref, ''), coalesce(p_meta, '{}'::jsonb))
  on conflict do nothing;

  return v_points;
end $$;
revoke all on function public.record_activity(uuid, uuid, text, text, numeric, jsonb) from public;
revoke all on function public.record_activity(uuid, uuid, text, text, numeric, jsonb) from anon, authenticated;

-- Начисление — только серверными триггерами и service_role.
-- Клиентских RPC для выдачи очков намеренно нет: иначе можно накрутить «победы».

-- ── 2. Автоначисление очков по событиям сайта/бота ──────────────────────────

-- Чат: 0.5 за сообщение от 3 символов, кап 10/день.
create or replace function public.activity_on_chat()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.user_id is null or new.clan_id is null then return new; end if;
  if char_length(btrim(coalesce(new.body, ''))) < 3 then return new; end if;
  perform public.record_activity(
    new.clan_id, new.user_id, 'chat', 'msg:' || new.id::text, 0.5,
    jsonb_build_object('message_id', new.id)
  );
  return new;
end $$;
drop trigger if exists trg_activity_chat on public.clan_messages;
create trigger trg_activity_chat after insert on public.clan_messages
for each row execute function public.activity_on_chat();

-- RSVP «буду»: +2 за ивент (повторные переключения не дублируются).
create or replace function public.activity_on_rsvp()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_clan uuid;
  v_starts timestamptz;
begin
  if new.answer <> 'yes' then return new; end if;
  select clan_id, starts_at into v_clan, v_starts from public.clan_events where id = new.event_id;
  if v_clan is not null and v_starts >= now() - interval '6 hours' then
    perform public.record_activity(
      v_clan, new.user_id, 'rsvp', 'rsvp:' || new.event_id::text, 2,
      jsonb_build_object('event_id', new.event_id)
    );
  end if;
  return new;
end $$;
drop trigger if exists trg_activity_rsvp on public.event_rsvps;
create trigger trg_activity_rsvp after insert or update of answer on public.event_rsvps
for each row execute function public.activity_on_rsvp();

-- Тактика: +5 автору публикации.
create or replace function public.activity_on_tactic()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.author_id is null or new.clan_id is null then return new; end if;
  perform public.record_activity(
    new.clan_id, new.author_id, 'tactic', 'tactic:' || new.id::text, 5,
    jsonb_build_object('gallery_id', new.id)
  );
  return new;
end $$;
drop trigger if exists trg_activity_tactic on public.tactics_gallery;
create trigger trg_activity_tactic after insert on public.tactics_gallery
for each row execute function public.activity_on_tactic();

-- Матч: +5 каждому участнику из match_stats, +10 за победу.
create or replace function public.activity_on_match_stat()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid;
  v_clan uuid;
  v_result text;
  v_place text;
begin
  if new.player_id is null then return new; end if;
  select user_id into v_user from public.players where id = new.player_id;
  if v_user is null then return new; end if;
  select clan_id, result::text, place::text into v_clan, v_result, v_place
    from public.matches where id = new.match_id;
  if v_clan is null then return new; end if;

  perform public.record_activity(
    v_clan, v_user, 'match', 'match:' || new.match_id::text, 5,
    jsonb_build_object('match_id', new.match_id)
  );
  if lower(coalesce(v_result, '')) like '%побед%' or v_place = '1' then
    perform public.record_activity(
      v_clan, v_user, 'win', 'win:' || new.match_id::text, 10,
      jsonb_build_object('match_id', new.match_id)
    );
  end if;
  return new;
end $$;
drop trigger if exists trg_activity_match_stat on public.match_stats;
create trigger trg_activity_match_stat after insert on public.match_stats
for each row execute function public.activity_on_match_stat();

-- ── 3. Слоты и запись на ивенты ─────────────────────────────────────────────
create table if not exists public.event_slots (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.clan_events(id) on delete cascade,
  role text not null check (char_length(role) between 1 and 40),
  capacity integer not null default 2 check (capacity between 1 and 100),
  created_at timestamptz not null default now(),
  unique (event_id, role)
);
create index if not exists event_slots_event_idx on public.event_slots (event_id);
alter table public.event_slots enable row level security;

create table if not exists public.event_signups (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.clan_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'any' check (char_length(role) between 1 and 40),
  status text not null default 'going' check (status in ('going','waitlist','declined')),
  checked_in_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, user_id)
);
create index if not exists event_signups_event_status_idx on public.event_signups (event_id, status);
create index if not exists event_signups_user_idx on public.event_signups (user_id);
alter table public.event_signups enable row level security;

drop policy if exists event_slots_select on public.event_slots;
create policy event_slots_select on public.event_slots for select to authenticated
  using (exists (
    select 1 from public.clan_events e
    where e.id = event_id and public.is_clan_member(e.clan_id)
  ));
drop policy if exists event_slots_write on public.event_slots;
create policy event_slots_write on public.event_slots for all to authenticated
  using (exists (
    select 1 from public.clan_events e
    where e.id = event_id and public.can_edit_clan(e.clan_id)
  ))
  with check (exists (
    select 1 from public.clan_events e
    where e.id = event_id and public.can_edit_clan(e.clan_id)
  ));

drop policy if exists event_signups_select on public.event_signups;
create policy event_signups_select on public.event_signups for select to authenticated
  using (exists (
    select 1 from public.clan_events e
    where e.id = event_id and public.is_clan_member(e.clan_id)
  ));
drop policy if exists event_signups_insert on public.event_signups;
create policy event_signups_insert on public.event_signups for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.clan_events e
      where e.id = event_id and public.is_clan_member(e.clan_id)
    )
  );
drop policy if exists event_signups_update on public.event_signups;
create policy event_signups_update on public.event_signups for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
drop policy if exists event_signups_delete on public.event_signups;
create policy event_signups_delete on public.event_signups for delete to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.event_slots to authenticated;
grant select, insert, update, delete on public.event_signups to authenticated;
grant select, insert, update, delete on public.event_slots to service_role;
grant select, insert, update, delete on public.event_signups to service_role;

-- Check-in: +10, когда впервые отмечен.
create or replace function public.activity_on_checkin()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_clan uuid;
  v_starts timestamptz;
begin
  select clan_id, starts_at into v_clan, v_starts from public.clan_events where id = new.event_id;
  if v_clan is not null
     and new.status = 'going'
     and new.checked_in_at between v_starts - interval '3 hours' and v_starts + interval '2 hours' then
    perform public.record_activity(
      v_clan, new.user_id, 'checkin', 'checkin:' || new.event_id::text, 10,
      jsonb_build_object('event_id', new.event_id)
    );
  end if;
  return new;
end $$;
drop trigger if exists trg_activity_checkin on public.event_signups;
create trigger trg_activity_checkin after update of checked_in_at on public.event_signups
for each row when (new.checked_in_at is not null and old.checked_in_at is null)
execute function public.activity_on_checkin();

-- Дефолтные роли для каждого нового ивента.
create or replace function public.seed_event_slots()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.event_slots (event_id, role, capacity) values
    (new.id, 'Штурм', 4),
    (new.id, 'Снайпер', 2),
    (new.id, 'Поддержка', 2),
    (new.id, 'Разведка', 2)
  on conflict (event_id, role) do nothing;
  return new;
end $$;
drop trigger if exists trg_seed_event_slots on public.clan_events;
create trigger trg_seed_event_slots after insert on public.clan_events
for each row execute function public.seed_event_slots();

-- Заполняем слоты у уже существующих ивентов.
insert into public.event_slots (event_id, role, capacity)
select e.id, v.role, v.capacity
from public.clan_events e
cross join (values ('Штурм', 4), ('Снайпер', 2), ('Поддержка', 2), ('Разведка', 2)) as v(role, capacity)
where not exists (
  select 1 from public.event_slots s where s.event_id = e.id and s.role = v.role
);

-- Повышение из листа ожидания, когда освободилось место.
create or replace function public.event_refresh_waitlist(p_event uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  r record;
  v_going integer;
  v_next uuid;
begin
  if v_uid is not null and not exists (
    select 1
    from public.clan_events e
    join public.clan_members m on m.clan_id = e.clan_id
    where e.id = p_event and m.user_id = v_uid
  ) then
    return;
  end if;

  for r in select role, capacity from public.event_slots where event_id = p_event loop
    select count(*) into v_going
      from public.event_signups
      where event_id = p_event and role = r.role and status = 'going';

    while v_going < r.capacity loop
      select id into v_next
        from public.event_signups
        where event_id = p_event and role = r.role and status = 'waitlist'
        order by created_at asc
        limit 1;
      exit when v_next is null;
      update public.event_signups
        set status = 'going', updated_at = now()
        where id = v_next;
      v_going := v_going + 1;
      v_next := null;
    end loop;
  end loop;
end $$;
revoke all on function public.event_refresh_waitlist(uuid) from public;
grant execute on function public.event_refresh_waitlist(uuid) to authenticated;
