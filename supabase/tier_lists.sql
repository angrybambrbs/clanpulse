-- ClanPulse · Конструктор тир-листов (опубликованные тир-листы).
-- Запустить в Supabase SQL Editor или применить как миграцию.

create table if not exists public.tier_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null default 'Игрок',
  author_avatar text,
  title text not null check (char_length(title) between 2 and 60),
  description text check (description is null or char_length(description) <= 500),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tier_lists_created_idx on public.tier_lists (created_at desc);
create index if not exists tier_lists_user_idx on public.tier_lists (user_id, created_at desc);
create index if not exists tier_lists_title_idx on public.tier_lists (title);


-- Привилегии таблицы (RLS применяется поверх них)
grant select, insert, update, delete on public.tier_lists to authenticated;

alter table public.tier_lists enable row level security;

drop policy if exists "authenticated read tier lists" on public.tier_lists;
create policy "authenticated read tier lists" on public.tier_lists
  for select to authenticated using (true);

drop policy if exists "authors insert own tier lists" on public.tier_lists;
create policy "authors insert own tier lists" on public.tier_lists
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "authors update own tier lists" on public.tier_lists;
create policy "authors update own tier lists" on public.tier_lists
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "authors delete own tier lists" on public.tier_lists;
create policy "authors delete own tier lists" on public.tier_lists
  for delete to authenticated using (user_id = auth.uid());

create or replace function public.touch_tier_lists_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists tier_lists_touch_updated_at on public.tier_lists;
create trigger tier_lists_touch_updated_at
  before update on public.tier_lists
  for each row execute function public.touch_tier_lists_updated_at();
