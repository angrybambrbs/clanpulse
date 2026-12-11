-- Связка сайт-аккаунта с Discord: переносим Discord ID в состав клана.
-- Нужно боту: он ищет пользователя по public.players.discord_id (DM, уведомления, роли).
-- Вход может быть через Google или почту, поэтому Discord ID берём из auth.identities.

-- 1) Заполняем discord_id при появлении/обновлении записи состава с user_id.
create or replace function public.sync_player_discord_id()
returns trigger language plpgsql security definer set search_path = public as $$
declare did text;
begin
  if new.user_id is null then return new; end if;
  select i.provider_id into did
    from auth.identities i
   where i.user_id = new.user_id and i.provider = 'discord'
   order by i.last_sign_in_at desc nulls last
   limit 1;
  if did is not null and did <> coalesce(new.discord_id, '') then
    update public.players set discord_id = did where id = new.id;
  end if;
  return new;
end $$;

drop trigger if exists on_player_discord_sync on public.players;
create trigger on_player_discord_sync
  after insert or update of user_id on public.players
  for each row execute function public.sync_player_discord_id();

-- 2) Заполняем discord_id у существующих записей, когда Discord привязывают к аккаунту.
create or replace function public.sync_identity_discord_id()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.provider = 'discord' and new.provider_id is not null then
    update public.players
       set discord_id = new.provider_id
     where user_id = new.user_id
       and discord_id is distinct from new.provider_id;
  end if;
  return new;
end $$;

drop trigger if exists on_identity_discord_sync on auth.identities;
create trigger on_identity_discord_sync
  after insert or update of provider_id on auth.identities
  for each row execute function public.sync_identity_discord_id();

-- 3) Разовая синхронизация уже существующих аккаунтов и состава.
update public.players p
   set discord_id = i.provider_id
  from auth.identities i
 where i.user_id = p.user_id
   and i.provider = 'discord'
   and p.user_id is not null
   and p.discord_id is distinct from i.provider_id;
