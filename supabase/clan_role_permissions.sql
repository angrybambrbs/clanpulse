-- Fine-grained clan role permissions. Owner is always full access; defaults are encoded in the app and in has_clan_perm().
create table if not exists public.clan_role_permissions (
  clan_id uuid not null references public.clans(id) on delete cascade,
  role text not null check (role in ('owner', 'officer', 'viewer')),
  perm text not null,
  allowed boolean not null default false,
  primary key (clan_id, role, perm)
);
alter table public.clan_role_permissions enable row level security;

drop policy if exists role_perms_select on public.clan_role_permissions;
create policy role_perms_select on public.clan_role_permissions for select to authenticated
  using (public.is_clan_member(clan_id));
drop policy if exists role_perms_write on public.clan_role_permissions;
create policy role_perms_insert on public.clan_role_permissions for insert to authenticated
  with check (exists (select 1 from public.clan_members cm
    where cm.clan_id = clan_id and cm.user_id = (select auth.uid()) and cm.role = 'owner'));
create policy role_perms_update on public.clan_role_permissions for update to authenticated
  using (exists (select 1 from public.clan_members cm
    where cm.clan_id = clan_id and cm.user_id = (select auth.uid()) and cm.role = 'owner'))
  with check (exists (select 1 from public.clan_members cm
    where cm.clan_id = clan_id and cm.user_id = (select auth.uid()) and cm.role = 'owner'));
create policy role_perms_delete on public.clan_role_permissions for delete to authenticated
  using (exists (select 1 from public.clan_members cm
    where cm.clan_id = clan_id and cm.user_id = (select auth.uid()) and cm.role = 'owner'));

create or replace function public.has_clan_perm(p_clan uuid, p_perm text)
returns boolean language sql security definer set search_path = 'public'
as $$
  select coalesce(
    (select rp.allowed from public.clan_role_permissions rp
      join public.clan_members cm on cm.clan_id = rp.clan_id
      where rp.clan_id = p_clan
        and rp.perm = p_perm
        and rp.role = cm.role
        and cm.user_id = auth.uid()
      limit 1),
    case
      when exists (select 1 from public.clan_members cm where cm.clan_id = p_clan and cm.user_id = auth.uid() and cm.role = 'owner') then true
      when exists (select 1 from public.clan_members cm where cm.clan_id = p_clan and cm.user_id = auth.uid() and cm.role = 'officer')
        then p_perm in ('match','roster','treasury','tactics','events','apps','invites','polls','audit')
      else false
    end
  );
$$;
revoke all on function public.has_clan_perm(uuid, text) from public, anon;
grant execute on function public.has_clan_perm(uuid, text) to authenticated;

-- Polls are the first module fully backed by the fine-grained permission.
drop policy if exists polls_insert on public.clan_polls;
create policy polls_insert on public.clan_polls for insert to authenticated
  with check (public.has_clan_perm(clan_id, 'polls'));
drop policy if exists polls_update on public.clan_polls;
create policy polls_update on public.clan_polls for update to authenticated
  using (public.has_clan_perm(clan_id, 'polls')) with check (public.has_clan_perm(clan_id, 'polls'));
drop policy if exists polls_delete on public.clan_polls;
create policy polls_delete on public.clan_polls for delete to authenticated
  using (public.has_clan_perm(clan_id, 'polls'));
