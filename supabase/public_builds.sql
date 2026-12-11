-- Public community builds for the ClanPulse build calculator.
-- Builds are readable by authenticated users; only the author can edit/delete.
-- Likes are separate rows; like counts are maintained by a security-definer RPC.

create table if not exists public.public_builds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null default 'Игрок',
  author_avatar text,
  title text not null check (char_length(title) between 2 and 60),
  description text check (description is null or char_length(description) <= 500),
  build jsonb not null,
  snapshot jsonb not null default '{}'::jsonb,
  likes integer not null default 0 check (likes >= 0),
  views integer not null default 0 check (views >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.public_build_likes (
  build_id uuid not null references public.public_builds(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (build_id, user_id)
);

create index if not exists public_builds_created_idx on public.public_builds (created_at desc);
create index if not exists public_builds_likes_idx on public.public_builds (likes desc, created_at desc);
create index if not exists public_builds_user_idx on public.public_builds (user_id, created_at desc);
create index if not exists public_build_likes_user_idx on public.public_build_likes (user_id);

alter table public.public_builds enable row level security;
alter table public.public_build_likes enable row level security;

drop policy if exists "authenticated read public builds" on public.public_builds;
create policy "authenticated read public builds" on public.public_builds
  for select to authenticated using (true);

drop policy if exists "authors insert own builds" on public.public_builds;
create policy "authors insert own builds" on public.public_builds
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "authors update own builds" on public.public_builds;
create policy "authors update own builds" on public.public_builds
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "authors delete own builds" on public.public_builds;
create policy "authors delete own builds" on public.public_builds
  for delete to authenticated using (user_id = auth.uid());

drop policy if exists "authenticated read build likes" on public.public_build_likes;
create policy "authenticated read build likes" on public.public_build_likes
  for select to authenticated using (true);

drop policy if exists "users insert own build likes" on public.public_build_likes;
create policy "users insert own build likes" on public.public_build_likes
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "users delete own build likes" on public.public_build_likes;
create policy "users delete own build likes" on public.public_build_likes
  for delete to authenticated using (user_id = auth.uid());

create or replace function public.touch_public_build_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists public_builds_touch_updated_at on public.public_builds;
create trigger public_builds_touch_updated_at
  before update on public.public_builds
  for each row execute function public.touch_public_build_updated_at();

create or replace function public.toggle_build_like(p_build_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_likes integer;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if not exists (select 1 from public.public_builds where id = p_build_id) then
    raise exception 'build not found';
  end if;

  if exists (
    select 1 from public.public_build_likes
    where build_id = p_build_id and user_id = auth.uid()
  ) then
    delete from public.public_build_likes
    where build_id = p_build_id and user_id = auth.uid();
  else
    insert into public.public_build_likes (build_id, user_id)
    values (p_build_id, auth.uid());
  end if;

  update public.public_builds
  set likes = (select count(*) from public.public_build_likes where build_id = p_build_id)
  where id = p_build_id
  returning likes into v_likes;

  return coalesce(v_likes, 0);
end;
$$;

create or replace function public.increment_build_view(p_build_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.public_builds
  set views = views + 1
  where id = p_build_id;
$$;

revoke all on function public.toggle_build_like(uuid) from public;
revoke all on function public.increment_build_view(uuid) from public;
grant execute on function public.toggle_build_like(uuid) to authenticated;
grant execute on function public.increment_build_view(uuid) to authenticated;

-- Grant table access for RLS policies to take effect.
grant select, insert, update, delete on public.public_builds to authenticated;
grant select on public.public_build_likes to authenticated;
