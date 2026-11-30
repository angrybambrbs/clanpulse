-- Merge permissive "read" + "ALL" policy pairs into one policy per action.
-- SELECT = read OR write; INSERT/UPDATE/DELETE keep the original write condition.
-- Permissions are not broadened: the write condition is never used for SELECT-only users.

-- clan_quests (authenticated)
DROP POLICY IF EXISTS "clan_quests_read" ON public.clan_quests;
DROP POLICY IF EXISTS "clan_quests_write" ON public.clan_quests;
CREATE POLICY "clan_quests_read" ON public.clan_quests FOR SELECT TO authenticated
  USING ((((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE (clan_members.user_id = ( SELECT auth.uid() AS uid))))) OR is_clan_member(clan_id)) OR ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text, 'member'::text])))))));
CREATE POLICY "clan_quests_write_delete" ON public.clan_quests FOR DELETE TO authenticated
  USING ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text, 'member'::text]))))));
CREATE POLICY "clan_quests_write_insert" ON public.clan_quests FOR INSERT TO authenticated
  WITH CHECK ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text, 'member'::text]))))));
CREATE POLICY "clan_quests_write_update" ON public.clan_quests FOR UPDATE TO authenticated
  USING ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text, 'member'::text]))))))
  WITH CHECK ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text, 'member'::text]))))));

-- clan_season_results, clan_seasons, clan_tournaments (authenticated, owner/officer write)
DROP POLICY IF EXISTS "clan_season_results_read" ON public.clan_season_results;
DROP POLICY IF EXISTS "clan_season_results_write" ON public.clan_season_results;
CREATE POLICY "clan_season_results_read" ON public.clan_season_results FOR SELECT TO authenticated
  USING ((((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE (clan_members.user_id = ( SELECT auth.uid() AS uid))))) OR is_clan_member(clan_id)) OR ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text])))))));
CREATE POLICY "clan_season_results_write_delete" ON public.clan_season_results FOR DELETE TO authenticated
  USING ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text]))))));
CREATE POLICY "clan_season_results_write_insert" ON public.clan_season_results FOR INSERT TO authenticated
  WITH CHECK ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text]))))));
CREATE POLICY "clan_season_results_write_update" ON public.clan_season_results FOR UPDATE TO authenticated
  USING ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text]))))))
  WITH CHECK ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text]))))));

DROP POLICY IF EXISTS "clan_seasons_read" ON public.clan_seasons;
DROP POLICY IF EXISTS "clan_seasons_write" ON public.clan_seasons;
CREATE POLICY "clan_seasons_read" ON public.clan_seasons FOR SELECT TO authenticated
  USING ((((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE (clan_members.user_id = ( SELECT auth.uid() AS uid))))) OR is_clan_member(clan_id)) OR ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text])))))));
CREATE POLICY "clan_seasons_write_delete" ON public.clan_seasons FOR DELETE TO authenticated
  USING ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text]))))));
CREATE POLICY "clan_seasons_write_insert" ON public.clan_seasons FOR INSERT TO authenticated
  WITH CHECK ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text]))))));
CREATE POLICY "clan_seasons_write_update" ON public.clan_seasons FOR UPDATE TO authenticated
  USING ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text]))))))
  WITH CHECK ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text]))))));

DROP POLICY IF EXISTS "clan_tournaments_read" ON public.clan_tournaments;
DROP POLICY IF EXISTS "clan_tournaments_write" ON public.clan_tournaments;
CREATE POLICY "clan_tournaments_read" ON public.clan_tournaments FOR SELECT TO authenticated
  USING ((((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE (clan_members.user_id = ( SELECT auth.uid() AS uid))))) OR is_clan_member(clan_id)) OR ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text])))))));
CREATE POLICY "clan_tournaments_write_delete" ON public.clan_tournaments FOR DELETE TO authenticated
  USING ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text]))))));
CREATE POLICY "clan_tournaments_write_insert" ON public.clan_tournaments FOR INSERT TO authenticated
  WITH CHECK ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text]))))));
CREATE POLICY "clan_tournaments_write_update" ON public.clan_tournaments FOR UPDATE TO authenticated
  USING ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text]))))))
  WITH CHECK ((clan_id IN ( SELECT clan_members.clan_id FROM clan_members WHERE ((clan_members.user_id = ( SELECT auth.uid() AS uid)) AND (clan_members.role = ANY (ARRAY['owner'::text, 'officer'::text]))))));

-- clan_weekly_quests and player_badges (public, member reads / can_edit_clan writes)
DROP POLICY IF EXISTS "clan_weekly_quests_read" ON public.clan_weekly_quests;
DROP POLICY IF EXISTS "clan_weekly_quests_write" ON public.clan_weekly_quests;
CREATE POLICY "clan_weekly_quests_read" ON public.clan_weekly_quests FOR SELECT TO public
  USING ((is_clan_member(clan_id) OR can_edit_clan(clan_id)));
CREATE POLICY "clan_weekly_quests_write_delete" ON public.clan_weekly_quests FOR DELETE TO public USING (can_edit_clan(clan_id));
CREATE POLICY "clan_weekly_quests_write_insert" ON public.clan_weekly_quests FOR INSERT TO public WITH CHECK (can_edit_clan(clan_id));
CREATE POLICY "clan_weekly_quests_write_update" ON public.clan_weekly_quests FOR UPDATE TO public USING (can_edit_clan(clan_id)) WITH CHECK (can_edit_clan(clan_id));

DROP POLICY IF EXISTS "player_badges_read" ON public.player_badges;
DROP POLICY IF EXISTS "player_badges_write" ON public.player_badges;
CREATE POLICY "player_badges_read" ON public.player_badges FOR SELECT TO public
  USING ((is_clan_member(clan_id) OR can_edit_clan(clan_id)));
CREATE POLICY "player_badges_write_delete" ON public.player_badges FOR DELETE TO public USING (can_edit_clan(clan_id));
CREATE POLICY "player_badges_write_insert" ON public.player_badges FOR INSERT TO public WITH CHECK (can_edit_clan(clan_id));
CREATE POLICY "player_badges_write_update" ON public.player_badges FOR UPDATE TO public USING (can_edit_clan(clan_id)) WITH CHECK (can_edit_clan(clan_id));

-- tactics_plans (public, member reads / can_edit_tactics writes)
DROP POLICY IF EXISTS "tactics_plans_read" ON public.tactics_plans;
DROP POLICY IF EXISTS "tactics_plans_write" ON public.tactics_plans;
CREATE POLICY "tactics_plans_read" ON public.tactics_plans FOR SELECT TO public
  USING ((is_clan_member(clan_id) OR can_edit_tactics(clan_id)));
CREATE POLICY "tactics_plans_write_delete" ON public.tactics_plans FOR DELETE TO public USING (can_edit_tactics(clan_id));
CREATE POLICY "tactics_plans_write_insert" ON public.tactics_plans FOR INSERT TO public WITH CHECK (can_edit_tactics(clan_id));
CREATE POLICY "tactics_plans_write_update" ON public.tactics_plans FOR UPDATE TO public USING (can_edit_tactics(clan_id)) WITH CHECK (can_edit_tactics(clan_id));

-- tactics_gallery_likes (public, guild-member reads / author-owned writes)
DROP POLICY IF EXISTS "tactics_likes_read" ON public.tactics_gallery_likes;
DROP POLICY IF EXISTS "tactics_likes_write" ON public.tactics_gallery_likes;
CREATE POLICY "tactics_likes_read" ON public.tactics_gallery_likes FOR SELECT TO public
  USING (((EXISTS ( SELECT 1 FROM tactics_gallery g WHERE ((g.id = tactics_gallery_likes.gallery_id) AND is_clan_member(g.clan_id)))) OR (user_id = ( SELECT auth.uid() AS uid))));
CREATE POLICY "tactics_likes_write_delete" ON public.tactics_gallery_likes FOR DELETE TO public USING (user_id = ( SELECT auth.uid() AS uid));
CREATE POLICY "tactics_likes_write_insert" ON public.tactics_gallery_likes FOR INSERT TO public WITH CHECK (user_id = ( SELECT auth.uid() AS uid));
CREATE POLICY "tactics_likes_write_update" ON public.tactics_gallery_likes FOR UPDATE TO public USING (user_id = ( SELECT auth.uid() AS uid)) WITH CHECK (user_id = ( SELECT auth.uid() AS uid));

-- Redundant duplicates.
DROP POLICY IF EXISTS "dm_read" ON public.direct_messages;
DROP POLICY IF EXISTS "notifications_delete_own" ON public.notifications;
