-- ClanPulse Wave 1: только таблицы слотов/записи, отдельным запросом.
-- Безопасно повторять. Запустить ОТДЕЛЬНО перед batch2/event_refresh_waitlist.

create table if not exists public.event_slots (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.clan_events(id) on delete cascade,
  role text not null check (char_length(role) between 1 and 40),
  capacity integer not null default 2 check (capacity between 1 and 100),
  created_at timestamptz not null default now(),
  unique (event_id, role)
);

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

create index if not exists event_slots_event_idx on public.event_slots (event_id);
create index if not exists event_signups_event_status_idx on public.event_signups (event_id, status);
create index if not exists event_signups_user_idx on public.event_signups (user_id);

alter table public.event_slots enable row level security;
alter table public.event_signups enable row level security;

-- Обновить кэш PostgREST (для Supabase REST API).
notify pgrst, 'reload schema';
