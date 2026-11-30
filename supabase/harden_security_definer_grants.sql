-- Internal trigger and cron functions must not be callable through PostgREST RPC.
-- EXECUTE is kept for postgres (owner) and service_role.
REVOKE ALL ON FUNCTION public.add_owner_member() FROM authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user_card() FROM authenticated;
REVOKE ALL ON FUNCTION public.log_application_decision() FROM authenticated;
REVOKE ALL ON FUNCTION public.log_clan_member_change() FROM authenticated;
REVOKE ALL ON FUNCTION public.notify_new_application() FROM authenticated;
REVOKE ALL ON FUNCTION public.notify_new_dm() FROM authenticated;
REVOKE ALL ON FUNCTION public.notify_new_rsvp() FROM authenticated;
REVOKE ALL ON FUNCTION public.notify_verification() FROM authenticated;
REVOKE ALL ON FUNCTION public.welcome_new_member() FROM authenticated;
REVOKE ALL ON FUNCTION public.create_data_backup(text) FROM authenticated;
REVOKE ALL ON FUNCTION public.send_event_reminders() FROM authenticated;
REVOKE ALL ON FUNCTION public.send_weekly_digest() FROM authenticated;
