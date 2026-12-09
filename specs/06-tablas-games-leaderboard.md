# SPEC 06 — Catálogo de juegos en Supabase y leaderboard global

> **Estado:** Implementado
> **Depende de:** SPEC 04, SPEC 05
> **Fecha:** 2026-12-08
> **Objetivo:** Mover el catálogo de juegos de `lib/games.ts` a una tabla `public.games` de Supabase (con FK desde `scores`) y añadir un leaderboard global entre todos los juegos, sumado al leaderboard por juego que ya existe.

---

## Por qué existe esta spec

Hoy el catálogo está escrito a mano en `lib/games.ts` (`GAMES`), y para añadir un juego hay que tocar código.
`public.scores` (SPEC 05) guarda `game_id` como texto libre, sin FK: se pueden guardar puntuaciones de juegos que no existen.
El usuario quiere dos piezas: un catálogo en base de datos (añadir un juego = insertar una fila) y un leaderboard global además del leaderboard por juego.

---

## Alcance

**Dentro:**

- Tabla nueva `public.games` con el catálogo, sembrada con los 8 juegos actuales de `lib/games.ts`.
- FK `scores.game_id → games.id` en la tabla existente `public.scores`. **No** se crea una tabla "leaderboard": los rankings se calculan desde `scores`.
- Vista `public.leaderboard_global`: la mejor partida de cada jugador (agrupada por `player_name`) entre **todos** los juegos del catálogo, con el juego en el que la consiguió.
- Leaderboard por juego: se mantiene como en SPEC 05 (`getTopScores`).
- `lib/games.ts` lee el catálogo de Supabase con `'use cache'` + `cacheTag("games")`. Desaparece la constante `GAMES` hardcodeada.
- Los consumidores del catálogo (home, biblioteca, detalle, reproductor, salón de la fama) reciben los juegos desde el servidor.
- `saveScoreAction` valida el juego contra `games` (`active = true` y `is_playable = true`) en vez de usar el `Set` hardcodeado `REAL_GAMES`.
- Salón de la Fama: nueva pestaña **GLOBAL**, la primera y seleccionada por defecto. Podio + tabla top 12 con columna extra JUEGO.
- Al guardar una puntuación se invalidan `scores:<gameId>` y `scores:global`.
- Migración SQL versionada en `supabase/migrations/` y aplicada vía MCP de Supabase.

**Fuera de alcance (para specs futuras):**

- Portar más juegos reales. Los simulados siguen guardando en `localStorage` y mostrando rankings mock por juego.
- Panel de administración para gestionar juegos. Los juegos se añaden con una migración o desde el dashboard de Supabase.
- Contador real de "Partidas" (`plays`): sigue mock.
- Auth real y rankings por usuario. El global agrupa por nombre.
- Ranking global normalizado (puntos por posición, suma de mejores).
- Leaderboard global en la home o en otras páginas fuera del salón.
- Paginación de rankings.
- Tipos generados (`database.types.ts`).
- Tests automatizados.

---

## Modelo de datos

### Tabla `public.games` (migración `supabase/migrations/<timestamp>_create_games.sql`)

```sql
create table public.games (
  id          text        primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  title       text        not null check (char_length(title) between 1 and 40),
  short_desc  text        not null,
  long_desc   text        not null,
  category    text        not null check (category in ('ARCADE','PUZZLE','SHOOTER','VERSUS')),
  cover       text        not null,                 -- clase CSS, p. ej. 'cover-asteroids'
  color       text        not null check (color in ('cyan','magenta','yellow','green')),
  is_playable boolean     not null default false,   -- true = motor real y guarda en Supabase
  active      boolean     not null default true,    -- false = oculto sin borrar sus scores
  sort_order  integer     not null default 0,
  created_at  timestamptz not null default now()
);

alter table public.games enable row level security;
grant select on public.games to anon, authenticated;
create policy "games_select_public" on public.games
  for select to anon, authenticated using (true);
-- Sin insert/update/delete para anon/authenticated.
```

- Seed en la misma migración: los 8 juegos de `lib/games.ts` con su `sort_order` actual (0–7). Solo `asteroids` tiene `is_playable = true`.
- `best` y `plays` **no** van en la tabla: `best` se calcula desde `scores` y `plays` es mock.

### Cambios en `public.scores`

```sql
alter table public.scores
  add constraint scores_game_id_fkey foreign key (game_id)
  references public.games (id) on update cascade on delete restrict;
```

- El índice `scores_game_rank_idx (game_id, score desc, created_at asc)` ya cubre la FK.
- La política `scores_insert_public` no cambia. La FK impide insertar puntuaciones de juegos que no existen.

### Vista `public.leaderboard_global`

```sql
create view public.leaderboard_global with (security_invoker = true) as
select distinct on (s.player_name)
  s.player_name, s.score, s.game_id, g.title as game_title, s.created_at
from public.scores s
join public.games g on g.id = s.game_id and g.active
order by s.player_name, s.score desc, s.created_at asc;

grant select on public.leaderboard_global to anon, authenticated;
```

- Se lee ordenada por `score desc, created_at asc`, con `limit 12`.
- Empate de puntuación entre jugadores: gana la partida más antigua (igual que SPEC 05).
- `player_name` ya llega en mayúsculas desde `saveScoreAction`, así que agrupar por el valor exacto equivale a agrupar por nombre.

### Tipos TypeScript

```ts
// lib/games.ts
export type Game = {
  id: string;
  title: string;
  short: string; // ← short_desc
  long: string; // ← long_desc
  cat: GameCategory; // ← category
  cover: string;
  color: GameColor;
  playable: boolean; // ← is_playable
};
export type GamesResult = { ok: true; games: Game[] } | { ok: false };
export async function getGames(): Promise<GamesResult>; // active, por sort_order
export async function getGame(id: string): Promise<Game | undefined>;

// lib/games-mock.ts: valores mock que antes vivían en GAMES
export const MOCK_STATS: Record<string, { best: number; plays: string }>;

// lib/scores-db.ts
export type GlobalRow = ScoreRow & { gameId: string; gameTitle: string };
export async function getGlobalTop(
  limit: number,
): Promise<{ ok: true; rows: GlobalRow[] } | { ok: false }>;
export const GLOBAL_SCORES_TAG = "scores:global";
```

- Las funciones cacheadas internas lanzan si hay error (así el error no se cachea); `getGames`/`getGame` lo capturan, igual que `scores-db.ts`. `getGame` devuelve `undefined` también ante error, y el detalle responde 404.

---

## Archivos

- **Nuevo:** `supabase/migrations/<timestamp>_create_games.sql` (tabla + seed + FK + vista).
- **Nuevo:** `lib/games-mock.ts`.
- **Cambia:** `lib/games.ts` (lee de Supabase, sin `GAMES`).
- **Cambia:** `lib/scores-db.ts` (`getGlobalTop`, tag global).
- **Cambia:** `app/games/[id]/play/actions.ts` (validación contra `games`, invalida el tag global).
- **Cambia:** `app/page.tsx`, `components/home/home.tsx`, `app/games/page.tsx`, `components/library.tsx`, `app/games/[id]/page.tsx`, `app/games/[id]/play/page.tsx`, `app/hall-of-fame/page.tsx`, `components/hall-of-fame.tsx`, `app/globals.css` (columna JUEGO en `.hall-table` de la pestaña GLOBAL).
- **Sin cambios:** `components/game-player.tsx` y `components/game-card.tsx` (solo usan el tipo `Game`).

---

## Plan de implementación

1. Releer en `node_modules/next/dist/docs/` lo que dicen sobre `generateStaticParams` asíncrono con `cacheComponents`, `'use cache'` y `cacheLife`. Anotar en Decisiones cualquier diferencia con lo previsto.
2. Crear la migración (tabla `games` + seed + FK + vista) y aplicarla con `apply_migration`. Verificación: `list_tables` muestra `games` con RLS activo; `get_advisors` (security) sin alertas nuevas; `select * from leaderboard_global` devuelve las filas actuales de asteroids.
3. Crear `lib/games-mock.ts` y reescribir `lib/games.ts` con `getGames`/`getGame` cacheados. Mantener los tipos `GameCategory`, `GameColor`, `CATS` y `CategoryFilter`.
4. Migrar los consumidores: home y biblioteca reciben `games` por props desde su `page.tsx`; detalle y reproductor usan `getGame`; `generateStaticParams` usa `getGames`. Verificación: `npm run build` pasa y las páginas muestran los 8 juegos como antes.
5. Generalizar el detalle y la biblioteca. Para juegos con `playable` se usan las puntuaciones reales (`getTopScores`/`getBestScore`); para el resto, `seededScores` + `MOCK_STATS`. Esto sustituye los `if (game.id === "asteroids")` y los `bestOverrides` hardcodeados.
6. `saveScoreAction`: sustituir `REAL_GAMES` por `getGame(gameId)` y exigir `playable`. Tras guardar, `updateTag(scoresTag(gameId))` + `updateTag(GLOBAL_SCORES_TAG)`.
7. Añadir `getGlobalTop` en `lib/scores-db.ts` con `cacheTag(GLOBAL_SCORES_TAG)`.
8. Salón de la Fama: pestaña GLOBAL primera y por defecto, con podio + tabla top 12 + columna JUEGO, y los mismos estados vacío y error. Las pestañas de juegos con `playable` usan datos reales; el resto, mock.
9. Verificar la invalidación: guardar una partida de ASTEROIDS y comprobar que la pestaña GLOBAL y la de ASTEROIDS se actualizan sin reiniciar el servidor.
10. `npm run lint` y `npm run build` sin errores.

---

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `public.games` existe en el proyecto remoto con RLS activado, solo política de `select` y 8 filas; el archivo de migración está en `supabase/migrations/`.
- [ ] Un `insert` en `scores` con `game_id = 'no-existe'` es rechazado por la FK.
- [ ] Un `insert`/`update`/`delete` en `games` con la clave publicable (anon) es rechazado.
- [ ] `lib/games.ts` no contiene la lista hardcodeada de juegos; `grep -rn "GAMES" app components lib` no devuelve usos de una constante de catálogo.
- [ ] Home, `/games`, `/games/[id]` y `/hall-of-fame` muestran los mismos 8 juegos, en el mismo orden y con los mismos textos que antes de esta spec.
- [ ] Insertar una fila nueva en `games` (desde SQL) con `active = true` hace que el juego aparezca en `/games` cuando expira la caché (o tras un `npm run build`), sin cambios de código.
- [ ] Poner `active = false` en un juego lo oculta de `/games`, del salón y del global; `/games/<id>` devuelve 404.
- [ ] `saveScoreAction` con un juego no jugable (`caida`) o inexistente devuelve "JUEGO NO VÁLIDO." sin insertar nada.
- [ ] `/hall-of-fame` abre por defecto en la pestaña GLOBAL.
- [ ] La pestaña GLOBAL muestra como mucho 12 filas, una por `player_name`, con su mejor puntuación, el título del juego en que la logró y la fecha, ordenadas por puntuación desc (empate: la más antigua primero).
- [ ] Si un jugador tiene varias partidas, en GLOBAL solo aparece la de mayor puntuación.
- [ ] Con `scores` vacía, GLOBAL muestra "SÉ EL PRIMERO EN JUGAR" y el podio con `—`.
- [ ] Con error de lectura, GLOBAL muestra "RANKING NO DISPONIBLE" y la página carga sin error 500.
- [ ] Guardar una puntuación de ASTEROIDS que supere al #1 global la muestra primera en GLOBAL al recargar `/hall-of-fame`, sin reiniciar el servidor.
- [ ] Las pestañas por juego, el detalle y la biblioteca se comportan igual que tras SPEC 05 (ASTEROIDS real; el resto, mock).
- [ ] Recargar las páginas afectadas no produce errores de hidratación en consola.

---

## Decisiones

- **Sí:** tabla `games` como fuente única del catálogo. Pedido del usuario: añadir un juego = insertar una fila.
- **Sí:** adaptar `scores` (FK) en vez de crear una tabla "leaderboard". Una tabla de rankings materializada habría que mantenerla sincronizada; los rankings se derivan de `scores`.
- **No:** tabla `leaderboard` separada ni triggers para mantenerla.
- **Sí:** global = top de partidas mezcladas de todos los juegos (opción a). Decisión del usuario.
- **No:** puntos por posición ni suma de mejores. Descartados por el usuario.
- **Aceptado:** los juegos con escalas altas (CAÍDA ~184K) dominarán el global frente a los de escala baja (DUELO PIXEL ~24) cuando sean reales.
- **Sí:** agrupado por `player_name`; una fila por jugador con su mejor partida. Decisión del usuario; sin auth no hay otra identidad.
- **Sí:** el global incluye todos los juegos activos del catálogo, sin filtrar por `is_playable`. Decisión del usuario. Hoy solo ASTEROIDS escribe en `scores`; cuando se porten más juegos entrarán solos al global.
- **No:** guardar en Supabase las puntuaciones aleatorias de los juegos simulados. Ensuciarían el ranking real.
- **Sí:** vista con `security_invoker = true`. Respeta las políticas RLS de `scores` y `games`. **No:** función `security definer`.
- **Sí:** `is_playable` en la tabla. Decide qué juegos usan datos reales y cuáles pueden guardar, sin `if (id === "asteroids")` en el código.
- **Sí:** `active` para ocultar juegos sin borrar sus puntuaciones (FK `on delete restrict`).
- **Sí:** `best` calculado y `plays` mock en `lib/games-mock.ts`. **No:** columnas mock en la base de datos.
- **Sí:** catálogo cacheado con `cacheTag("games")` y `cacheLife` por defecto. Los cambios en `games` se hacen fuera de la app, así que no hay `updateTag` para ese tag; aparecen al expirar la caché o en el siguiente build.
- **Sí:** GLOBAL como primera pestaña del salón y la que se abre por defecto.
- **Sí (ajuste en implementación):** la lectura del catálogo vive en `lib/games-db.ts` (solo servidor) y `lib/games.ts` conserva tipos y `CATS`. Motivo: `library.tsx` y `hall-of-fame.tsx` son Client Components e importan de `lib/games.ts`; mezclar ahí `next/cache` y el cliente de Supabase lo arrastraría al bundle del navegador. Igual que el par `lib/scores.ts` / `lib/scores-db.ts`.
- **Sí (ajuste en implementación):** `GameCard` recibe `best` obligatorio (ya formateado) porque `Game` ya no tiene `best`.
- **Sí (paso 1, docs Next 16.5):** con Cache Components, `generateStaticParams` debe devolver al menos un param; `getGameParams()` usa `[{ id: "asteroids" }]` como fallback. `cacheLife("default")` explícito en el catálogo, como recomiendan las docs.
- **Sí (ajuste en implementación):** `export const instant = false` en `app/games/[id]/page.tsx` y `app/games/[id]/play/page.tsx`. En dev, la validación de Instant Navigations (Partial Prefetching) marcaba el `await params` en la raíz de la página. Toda la página depende del juego, así que no hay App Shell común; los ids del catálogo se siguen prerenderizando con `generateStaticParams` y `notFound()` mantiene el 404 real. **No:** envolver en `<Suspense>`, porque `notFound()` dentro de un límite en streaming responde 200.
- **Sí:** `game-player.tsx` sigue eligiendo el motor por `game.id === "asteroids"`. Qué motor corresponde a cada id es código, no datos.

---

## Riesgos

| Riesgo                                                                        | Mitigación                                                                                                        |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Supabase inaccesible en build → `generateStaticParams` vacío y el build falla | Si `getGames` falla, `generateStaticParams` devuelve `[{ id: "asteroids" }]`; el resto se renderiza bajo demanda. |
| Catálogo inaccesible en runtime → páginas sin juegos                          | `getGames` devuelve `{ ok: false }`; la biblioteca muestra "CATÁLOGO NO DISPONIBLE" y la página no da 500.        |
| FK falla al aplicarse si `scores` tiene un `game_id` fuera del seed           | El seed va antes de la FK; antes de aplicar, verificar con `select distinct game_id from scores`.                 |
| Un juego nuevo con `cover` sin clase CSS se ve sin portada                    | Documentado: un `cover` nuevo necesita su clase en `app/globals.css`.                                             |
| Cambios en `games` tardan en verse por la caché                               | Aceptado; documentado en Decisiones.                                                                              |

---

## Lo que **no** está en esta spec

- Más juegos reales.
- Panel de administración de juegos.
- Contador real de partidas.
- Auth real y rankings por usuario.
- Ranking global normalizado.
- Global fuera del Salón de la Fama.
- Paginación, tipos generados, tests.

Cada uno de estos, si llega, va en su propia spec.
