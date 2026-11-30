-- Server-side reminders should use the dedicated type the frontend knows how to label.
-- Client-side localStorage reminders were removed to avoid duplicates.
create or replace function public.send_event_reminders()
returns integer language plpgsql security definer set search_path = 'public'
as $$
declare e record; v_cnt integer := 0;
begin
  for e in select id, clan_id, title, note, starts_at, created_by from public.clan_events
    where reminded_at is null and starts_at > now() and starts_at <= now() + interval '30 hours'
  loop
    insert into public.notifications (user_id, type, title, body, href, actor_id)
    select cm.user_id, 'event_reminder', 'Скоро событие',
           coalesce(e.title, 'Событие клана') ||
             case when e.note is not null and e.note <> '' then ': ' || left(e.note, 140) else '' end,
           'events', e.created_by
    from public.clan_members cm where cm.clan_id = e.clan_id;
    update public.clan_events set reminded_at = now() where id = e.id;
    v_cnt := v_cnt + 1;
  end loop;
  return v_cnt;
end $$;
revoke all on function public.send_event_reminders() from public, anon, authenticated;
