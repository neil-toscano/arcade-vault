-- SPEC 05: tabla genérica de puntuaciones (primer uso: ASTEROIDS).

create table public.scores (
  id          bigint generated always as identity primary key,
  game_id     text        not null check (game_id ~ '^[a-z0-9-]{1,40}$'),
  player_name text        not null check (char_length(btrim(player_name)) between 1 and 10),
  score       integer     not null check (score between 0 and 1000000),
  created_at  timestamptz not null default now()
);

comment on table public.scores is 'Puntuaciones de partidas. Inserción anónima vía Server Action; sin update/delete.';

create index scores_game_rank_idx on public.scores (game_id, score desc, created_at asc);

alter table public.scores enable row level security;

grant select, insert on public.scores to anon, authenticated;

create policy "scores_select_public" on public.scores
  for select to anon, authenticated
  using (true);

-- Repite los CHECK de la tabla para que la política no sea un "always true".
create policy "scores_insert_public" on public.scores
  for insert to anon, authenticated
  with check (
    game_id ~ '^[a-z0-9-]{1,40}$'
    and char_length(btrim(player_name)) between 1 and 10
    and score between 0 and 1000000
  );
