-- Мониторинг JS-ошибок сайта ClanPulse.
-- Идемпотентно: можно применять повторно.
-- Вставлять может любой посетитель (anon), читать/удалять — только платформенный админ.

create table if not exists public.site_errors (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  message text not null check (char_length(message) between 1 and 500),
  stack text check (stack is null or char_length(stack) <= 8000),
  source text check (source is null or char_length(source) <= 300),
  line integer,
  col integer,
  page text check (page is null or char_length(page) <= 200),
  build text check (build is null or char_length(build) <= 40),
  user_id uuid,
  role text check (role is null or char_length(role) <= 20),
  ua text check (ua is null or char_length(ua) <= 300),
  viewport text check (viewport is null or char_length(viewport) <= 20)
);

create index if not exists site_errors_created_idx on public.site_errors (created_at desc);
create index if not exists site_errors_page_idx on public.site_errors (page, created_at desc);

alter table public.site_errors enable row level security;

drop policy if exists site_errors_insert on public.site_errors;
create policy site_errors_insert on public.site_errors
  for insert to anon, authenticated
  with check (true);

drop policy if exists site_errors_select_admin on public.site_errors;
create policy site_errors_select_admin on public.site_errors
  for select to authenticated
  using (public.is_platform_admin());

drop policy if exists site_errors_delete_admin on public.site_errors;
create policy site_errors_delete_admin on public.site_errors
  for delete to authenticated
  using (public.is_platform_admin());

grant insert on public.site_errors to anon, authenticated;
grant select, delete on public.site_errors to authenticated;

notify pgrst, 'reload schema';
