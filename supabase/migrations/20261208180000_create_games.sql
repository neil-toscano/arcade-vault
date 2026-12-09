-- SPEC 06: catálogo de juegos, FK desde scores y leaderboard global.

create table public.games (
  id          text        primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  title       text        not null check (char_length(title) between 1 and 40),
  short_desc  text        not null,
  long_desc   text        not null,
  category    text        not null check (category in ('ARCADE', 'PUZZLE', 'SHOOTER', 'VERSUS')),
  cover       text        not null,
  color       text        not null check (color in ('cyan', 'magenta', 'yellow', 'green')),
  is_playable boolean     not null default false,
  active      boolean     not null default true,
  sort_order  integer     not null default 0,
  created_at  timestamptz not null default now()
);

comment on table public.games is 'Catálogo de juegos. Solo lectura pública; se gestiona por migración o dashboard.';
comment on column public.games.cover is 'Clase CSS de la portada (debe existir en app/globals.css).';
comment on column public.games.is_playable is 'true = motor real que guarda puntuaciones en Supabase.';
comment on column public.games.active is 'false = oculto en la app sin borrar sus puntuaciones.';

alter table public.games enable row level security;

grant select on public.games to anon, authenticated;

create policy "games_select_public" on public.games
  for select to anon, authenticated
  using (true);

insert into public.games (id, title, short_desc, long_desc, category, cover, color, is_playable, sort_order) values
  ('bloque-buster', 'BLOQUE BUSTER', 'Rebota la pelota y destruye muros de neón.',
   'Pilota una nave-paleta y rebota un núcleo de plasma para pulverizar muros de bloques cromáticos. Cada nivel reorganiza la grilla en patrones imposibles. ¿Hasta dónde llegará tu racha?',
   'ARCADE', 'cover-bricks', 'cyan', false, 0),
  ('caida', 'CAÍDA', 'Encaja las piezas antes de que el techo te aplaste.',
   'Piezas geométricas descienden desde la oscuridad. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas.',
   'PUZZLE', 'cover-tetro', 'magenta', false, 1),
  ('serpentina', 'SERPENTINA', 'Crece sin morder tu propia cola.',
   'Una serpiente de luz recorre la grilla buscando núcleos magenta. Cada bocado la alarga y la hace más veloz. Un movimiento en falso y se devora a sí misma.',
   'ARCADE', 'cover-snake', 'green', false, 2),
  ('gloton', 'GLOTÓN', 'Devora puntos y escapa de los fantasmas.',
   'Un círculo glotón patrulla un laberinto coleccionando puntos luminosos. Cuatro espectros lo persiguen, pero cada cierto tiempo aparece una píldora que invierte los papeles.',
   'ARCADE', 'cover-glot', 'yellow', false, 3),
  ('invasores', 'INVASORES', 'Defiende el planeta de filas alienígenas.',
   'Olas de pixeles hostiles descienden formación tras formación. Mueve tu cañón en horizontal y abre fuego con precisión, antes de que toquen la superficie.',
   'SHOOTER', 'cover-invaders', 'green', false, 4),
  ('asteroids', 'ASTEROIDS', 'Pulveriza asteroides en gravedad cero.',
   'Tu nave triangular flota en vacío absoluto. Dispara y rota para dividir rocas en fragmentos cada vez más pequeños. Cuidado con los OVNIs en el horizonte.',
   'SHOOTER', 'cover-asteroids', 'yellow', true, 5),
  ('ranaria', 'RANARIA', 'Cruza la autopista de pixeles.',
   'Salta entre carriles de coches a toda velocidad y troncos a la deriva en el río. Llega a los nenúfares antes de que se acabe el tiempo.',
   'ARCADE', 'cover-rana', 'green', false, 6),
  ('duelo-pixel', 'DUELO PIXEL', 'Dos paletas. Una pelota. Reflejos máximos.',
   'El duelo más puro: dos paletas verticales se enfrentan por rebotar una pelota luminosa. Modo solitario contra la CPU o partida local a dos jugadores.',
   'VERSUS', 'cover-duelo', 'cyan', false, 7);

-- scores.game_id debe existir en el catálogo. El índice scores_game_rank_idx ya empieza por game_id.
alter table public.scores
  add constraint scores_game_id_fkey foreign key (game_id)
  references public.games (id) on update cascade on delete restrict;

-- Mejor partida de cada jugador (por nombre) entre todos los juegos activos.
create view public.leaderboard_global with (security_invoker = true) as
select distinct on (s.player_name)
  s.player_name,
  s.score,
  s.game_id,
  g.title as game_title,
  s.created_at
from public.scores s
join public.games g on g.id = s.game_id and g.active
order by s.player_name, s.score desc, s.created_at asc;

comment on view public.leaderboard_global is 'Mejor partida por player_name entre juegos activos. Leer ordenada por score desc, created_at asc.';

grant select on public.leaderboard_global to anon, authenticated;
