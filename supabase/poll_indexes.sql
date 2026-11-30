create index if not exists clan_poll_votes_clan_idx on public.clan_poll_votes (clan_id);
create index if not exists clan_poll_votes_user_idx on public.clan_poll_votes (user_id);
create index if not exists clan_polls_created_by_idx on public.clan_polls (created_by);
