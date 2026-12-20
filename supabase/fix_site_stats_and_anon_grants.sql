-- Быстрое восстановление лендинг-счётчиков и прав анонимного чтения.
-- Применить в Supabase → SQL Editor → New query → Run.
-- Безопасно для повторного применения.

-- 1) Пересоздаём site_stats: простые счётчики, без тяжёлых join/RLS, с жёстким лимитом времени.
create or replace function public.site_stats()
returns table (
  clans bigint,
  players bigint,
  matches bigint,
  gallery bigint,
  messages bigint,
  events bigint
)
language sql
stable
security definer
set search_path = public, pg_temp
set statement_timeout = '5s'
as $func$
  select
    (select count(*) from public.clans),
    (select count(*) from public.players),
    (select count(*) from public.matches),
    (select count(*) from public.tactics_gallery),
    (select count(*) from public.clan_messages),
    (select count(*) from public.clan_events);
$func$;

comment on function public.site_stats() is 'Лендинг-счётчики: реальные количество кланов/игроков/боёв/тактик/сообщений/событий.';

grant execute on function public.site_stats() to anon, authenticated;

-- 2) RLS-политики многих таблиц вызывают эти функции. Если у anon нет EXECUTE,
--    публичные чтения падают с 42501 и выглядят как «тормозит/откис».
--    Обе функции security definer и для анонима возвращают false (auth.uid() is null).
grant execute on function public.is_clan_member(uuid) to anon, authenticated;
grant execute on function public.is_platform_admin() to anon, authenticated;

-- 3) Подстраховка: обновляем статистику планировщика после возможного роста таблиц.
analyze public.clans;
analyze public.players;
analyze public.matches;
analyze public.tactics_gallery;
analyze public.clan_messages;
analyze public.clan_events;
