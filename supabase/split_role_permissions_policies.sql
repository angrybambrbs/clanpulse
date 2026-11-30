-- Avoid a permissive SELECT overlap: split the ALL policy on clan_role_permissions.
drop policy if exists role_perms_write on public.clan_role_permissions;
create policy role_perms_insert on public.clan_role_permissions for insert to authenticated
  with check (exists (select 1 from public.clan_members cm where cm.clan_id = clan_id and cm.user_id = (select auth.uid()) and cm.role = 'owner'));
create policy role_perms_update on public.clan_role_permissions for update to authenticated
  using (exists (select 1 from public.clan_members cm where cm.clan_id = clan_id and cm.user_id = (select auth.uid()) and cm.role = 'owner'))
  with check (exists (select 1 from public.clan_members cm where cm.clan_id = clan_id and cm.user_id = (select auth.uid()) and cm.role = 'owner'));
create policy role_perms_delete on public.clan_role_permissions for delete to authenticated
  using (exists (select 1 from public.clan_members cm where cm.clan_id = clan_id and cm.user_id = (select auth.uid()) and cm.role = 'owner'));
