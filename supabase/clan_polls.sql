-- Clan polls: questions with up to 10 options, one vote per member.
create table if not exists public.clan_polls (
  id uuid primary key default gen_random_uuid(),
  clan_id uuid not null references public.clans(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  question text not null check (char_length(question) between 2 and 300),
  options jsonb not null check (
    jsonb_typeof(options) = 'array'
    and jsonb_array_length(options) between 2 and 10
  ),
  status text not null default 'open' check (status in ('open', 'closed')),
  closes_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists clan_polls_clan_created_idx on public.clan_polls (clan_id, created_at desc);
alter table public.clan_polls enable row level security;

create table if not exists public.clan_poll_votes (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.clan_polls(id) on delete cascade,
  clan_id uuid not null references public.clans(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  option_index integer not null check (option_index >= 0),
  created_at timestamptz not null default now(),
  unique (poll_id, user_id)
);
create index if not exists clan_poll_votes_poll_idx on public.clan_poll_votes (poll_id);
alter table public.clan_poll_votes enable row level security;

drop policy if exists polls_select on public.clan_polls;
create policy polls_select on public.clan_polls for select to authenticated
  using (public.is_clan_member(clan_id));
drop policy if exists polls_insert on public.clan_polls;
create policy polls_insert on public.clan_polls for insert to authenticated
  with check (public.can_edit_clan(clan_id));
drop policy if exists polls_update on public.clan_polls;
create policy polls_update on public.clan_polls for update to authenticated
  using (public.can_edit_clan(clan_id)) with check (public.can_edit_clan(clan_id));
drop policy if exists polls_delete on public.clan_polls;
create policy polls_delete on public.clan_polls for delete to authenticated
  using (public.can_edit_clan(clan_id));

drop policy if exists poll_votes_select on public.clan_poll_votes;
create policy poll_votes_select on public.clan_poll_votes for select to authenticated
  using (public.is_clan_member(clan_id));
drop policy if exists poll_votes_insert on public.clan_poll_votes;
create policy poll_votes_insert on public.clan_poll_votes for insert to authenticated
  with check (
    public.is_clan_member(clan_id)
    and user_id = (select auth.uid())
    and exists (
      select 1 from public.clan_polls p
      where p.id = poll_id
        and p.clan_id = clan_id
        and p.status = 'open'
        and (p.closes_at is null or p.closes_at > now())
        and option_index < jsonb_array_length(p.options)
    )
  );
drop policy if exists poll_votes_delete on public.clan_poll_votes;
create policy poll_votes_delete on public.clan_poll_votes for delete to authenticated
  using (user_id = (select auth.uid()));
