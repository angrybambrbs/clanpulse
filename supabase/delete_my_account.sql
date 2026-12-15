create or replace function public.delete_my_account_data()
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Нужно войти в аккаунт'; end if;

  -- отвязать записи состава клана от аккаунта (история клана остаётся)
  update public.players set user_id = null where user_id = uid;

  -- личные данные/членства
  delete from public.clan_applications where user_id = uid;
  delete from public.clan_members where user_id = uid;
  delete from public.nick_claims where user_id = uid;
  delete from public.feedback where user_id = uid;
  delete from public.profiles where user_id = uid;
  delete from public.user_cards where user_id = uid;

  -- личные сообщения (удаляем переписку пользователя)
  delete from public.direct_messages where sender_id = uid or recipient_id = uid;
end $$;
