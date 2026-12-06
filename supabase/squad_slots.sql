-- Порядок игроков внутри отряда (слоты 0..SQ_CAP-1).
alter table public.players add column if not exists squad_slot integer;
create index if not exists players_squad_slot_idx on public.players (clan_id, squad_id, squad_slot);
