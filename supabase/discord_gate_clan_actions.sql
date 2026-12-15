-- DB-гейт: клан-действия требуют привязанный Discord (бот/уведомления/состав).
-- UI тоже проверяет, но это защита на уровне данных.

create or replace function public.require_discord_identity()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Нужно войти в аккаунт';
  end if;
  if not exists (
    select 1 from auth.identities
    where user_id = auth.uid() and provider = 'discord'
  ) then
    raise exception 'Привяжи Discord в профиле, чтобы использовать клан-функции';
  end if;
end $$;

create or replace function public.join_clan(p_code text)
 returns uuid
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare inv clan_invites%rowtype;
begin
  perform public.require_discord_identity();
  select * into inv from clan_invites where code = p_code and expires_at > now();
  if not found then
    raise exception 'Приглашение недействительно или просрочено';
  end if;
  insert into clan_members (clan_id, user_id, role, display_name)
  values (inv.clan_id, auth.uid(), inv.role,
          coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', auth.jwt() -> 'user_metadata' ->> 'name'))
  on conflict (clan_id, user_id) do nothing;
  return inv.clan_id;
end;
$function$;

create or replace function public.apply_to_clan(cid uuid, msg text DEFAULT NULL::text)
 returns uuid
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare c clans%rowtype; aid uuid;
begin
  perform public.require_discord_identity();
  if not exists (select 1 from profiles where user_id = auth.uid()) then
    raise exception 'Сначала заполни профиль во вкладке «Профиль»';
  end if;
  if exists (select 1 from clan_members where user_id = auth.uid()) then
    raise exception 'Ты уже состоишь в клане';
  end if;
  select * into c from clans where id = cid;
  if not found then raise exception 'Клан не найден'; end if;
  if (select count(*) from clan_applications where user_id = auth.uid() and status = 'pending') >= 5 then
    raise exception 'Не больше 5 активных заявок одновременно';
  end if;
  insert into clan_applications (clan_id, user_id, clan_name, message)
  values (cid, auth.uid(), c.name, nullif(trim(msg), ''))
  returning id into aid;
  return aid;
exception when unique_violation then
  raise exception 'Заявка в этот клан уже отправлена';
end;
$function$;
