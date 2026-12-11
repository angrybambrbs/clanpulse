-- ClanPulse · платформенная модерация: read-only просмотр всех кланов.
-- Только SELECT. Не даёт прав на INSERT / UPDATE / DELETE и не создаёт уведомления.

do $$
declare
  t text;
  policy_name text;
  clan_tables text[] := array[
    'clans',
    'clan_members',
    'clan_applications',
    'clan_invites',
    'clan_role_permissions',
    'clan_messages',
    'clan_channels',
    'message_reactions',
    'tactics_plans',
    'tactics_gallery',
    'tactics_gallery_likes',
    'clan_events',
    'event_rsvps',
    'event_signups',
    'event_slots',
    'clan_polls',
    'clan_poll_votes',
    'clan_quests',
    'clan_weekly_quests',
    'clan_seasons',
    'clan_season_results',
    'clan_tournaments',
    'clan_player_badges',
    'player_badges',
    'clan_treasury',
    'clan_audit_log',
    'clan_digests',
    'clan_verifications',
    'clan_bot_settings',
    'clan_subscriptions',
    'matches',
    'match_stats',
    'players',
    'player_totals',
    'squads',
    'nick_claims',
    'activity_events'
  ];
begin
  foreach t in array clan_tables loop
    if exists (select 1 from pg_class where oid = to_regclass('public.' || quote_ident(t)) and relkind = 'r' and relrowsecurity) then
      policy_name := 'platform_admin_read_' || t;
      execute format('drop policy if exists %I on public.%I', policy_name, t);
      execute format('create policy %I on public.%I for select to authenticated using (public.is_platform_admin())', policy_name, t);
    end if;
  end loop;
end
$$;

-- RLS-политики для платформенного админа не дают прав на выборку без grant SELECT.
grant select on public.clan_digests to authenticated;
