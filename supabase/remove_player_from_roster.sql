-- Полное удаление игрока из состава офицером: деактивация + снятие привязки Discord и отряда.
create or replace function public.remove_player_from_roster(p_player uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  select clan_id into v from public.players where id = p_player;
  if v is null or not public.can_edit_clan(v) then return false; end if;
  update public.players set active = false, user_id = null, squad_id = null, squad_slot = null where id = p_player;
  return true;
end $$;
grant execute on function public.remove_player_from_roster(uuid) to authenticated;
