-- Wrap auth.uid() in (select ...) inside RLS policies so it is evaluated once per query.
-- Idempotent: policies that are already wrapped are skipped.
DO $$
DECLARE
  r record;
  v_using text;
  v_check text;
  v_needs boolean;
  v_roles text;
  v_sql text;
BEGIN
  FOR r IN SELECT * FROM pg_policies WHERE schemaname = 'public' LOOP
    v_using := r.qual;
    v_check := r.with_check;
    v_needs :=
      (coalesce(v_using, '') ~* 'auth\.uid\(\)' AND coalesce(v_using, '') !~* 'select[[:space:]]+auth\.uid\(\)')
      OR
      (coalesce(v_check, '') ~* 'auth\.uid\(\)' AND coalesce(v_check, '') !~* 'select[[:space:]]+auth\.uid\(\)');

    IF v_needs THEN
      IF v_using IS NOT NULL THEN
        v_using := regexp_replace(v_using, 'auth\.uid\(\)', '(select auth.uid())', 'gi');
      END IF;
      IF v_check IS NOT NULL THEN
        v_check := regexp_replace(v_check, 'auth\.uid\(\)', '(select auth.uid())', 'gi');
      END IF;

      v_roles := array_to_string(r.roles, ', ');
      EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', r.policyname, r.schemaname, r.tablename);

      v_sql := format('CREATE POLICY %I ON %I.%I FOR %s TO %s',
                      r.policyname, r.schemaname, r.tablename, r.cmd, v_roles);
      IF v_using IS NOT NULL THEN v_sql := v_sql || format(' USING (%s)', v_using); END IF;
      IF v_check IS NOT NULL THEN v_sql := v_sql || format(' WITH CHECK (%s)', v_check); END IF;
      EXECUTE v_sql;
    END IF;
  END LOOP;
END $$;

-- Drop duplicate index on clan_events (identical to clan_events_clan_starts_idx).
DROP INDEX IF EXISTS public.clan_events_idx;

-- Cover foreign keys that had no supporting index.
CREATE INDEX IF NOT EXISTS idx_clan_events_match_id_fkey ON public.clan_events (match_id);
CREATE INDEX IF NOT EXISTS idx_clan_messages_reply_to_fkey ON public.clan_messages (reply_to);
CREATE INDEX IF NOT EXISTS idx_clan_season_results_clan_id_fkey ON public.clan_season_results (clan_id);
CREATE INDEX IF NOT EXISTS idx_clan_season_results_player_id_fkey ON public.clan_season_results (player_id);
CREATE INDEX IF NOT EXISTS idx_clan_seasons_created_by_fkey ON public.clan_seasons (created_by);
CREATE INDEX IF NOT EXISTS idx_clan_tournaments_created_by_fkey ON public.clan_tournaments (created_by);
CREATE INDEX IF NOT EXISTS idx_clan_tournaments_mvp_player_id_fkey ON public.clan_tournaments (mvp_player_id);
CREATE INDEX IF NOT EXISTS idx_clan_treasury_created_by_fkey ON public.clan_treasury (created_by);
CREATE INDEX IF NOT EXISTS idx_clan_treasury_player_id_fkey ON public.clan_treasury (player_id);
CREATE INDEX IF NOT EXISTS idx_direct_messages_reply_to_fkey ON public.direct_messages (reply_to);
CREATE INDEX IF NOT EXISTS idx_dm_reports_sender_id_fkey ON public.dm_reports (sender_id);
CREATE INDEX IF NOT EXISTS idx_global_messages_reply_to_fkey ON public.global_messages (reply_to);
CREATE INDEX IF NOT EXISTS idx_global_messages_user_id_fkey ON public.global_messages (user_id);
CREATE INDEX IF NOT EXISTS idx_message_reactions_user_id_fkey ON public.message_reactions (user_id);
CREATE INDEX IF NOT EXISTS idx_nick_claims_decided_by_fkey ON public.nick_claims (decided_by);
CREATE INDEX IF NOT EXISTS idx_nick_claims_player_id_fkey ON public.nick_claims (player_id);
CREATE INDEX IF NOT EXISTS idx_nick_claims_user_id_fkey ON public.nick_claims (user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_actor_id_fkey ON public.notifications (actor_id);
CREATE INDEX IF NOT EXISTS idx_player_badges_player_id_fkey ON public.player_badges (player_id);
CREATE INDEX IF NOT EXISTS idx_referrals_referrer_id_fkey ON public.referrals (referrer_id);
CREATE INDEX IF NOT EXISTS idx_tactics_gallery_author_id_fkey ON public.tactics_gallery (author_id);
CREATE INDEX IF NOT EXISTS idx_tactics_gallery_likes_user_id_fkey ON public.tactics_gallery_likes (user_id);
CREATE INDEX IF NOT EXISTS idx_tactics_plans_updated_by_fkey ON public.tactics_plans (updated_by);
