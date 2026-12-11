-- 1) Allow notification types actually emitted by the frontend.
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check
  CHECK (type = ANY (ARRAY[
    'application', 'dm', 'rsvp', 'verification', 'digest',
    'mention', 'like', 'pin', 'event_reminder', 'quest',
    'feedback', 'report'
  ]::text[]));

-- 2) Enable pin/unpin in the global chat.
-- Only the pin columns are updatable by clients; message body stays immutable.
REVOKE UPDATE ON TABLE public.global_messages FROM authenticated;
GRANT UPDATE (pinned_at, pinned_by) ON TABLE public.global_messages TO authenticated;

DROP POLICY IF EXISTS global_messages_pin_update ON public.global_messages;
CREATE POLICY global_messages_pin_update ON public.global_messages
  FOR UPDATE TO authenticated
  USING (
    public.is_platform_admin()
    OR EXISTS (
      SELECT 1 FROM public.clan_members cm
      WHERE cm.user_id = (select auth.uid()) AND cm.role IN ('owner', 'officer')
    )
  )
  WITH CHECK (
    public.is_platform_admin()
    OR EXISTS (
      SELECT 1 FROM public.clan_members cm
      WHERE cm.user_id = (select auth.uid()) AND cm.role IN ('owner', 'officer')
    )
  );
