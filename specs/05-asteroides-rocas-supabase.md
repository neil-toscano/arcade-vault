# SPEC 05 — Juego real de asteroides (ASTEROIDS) con puntuaciones en Supabase

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 04
> **Fecha:** 2026-12-08
> **Objetivo:** Sustituir la simulación del reproductor de ASTEROIDS por el juego de asteroides de `references/02-asteroids/` portado a TypeScript dentro del CRT, y guardar/leer sus puntuaciones reales en una tabla `scores` de Supabase.

---

## Por qué existe esta spec

Hoy `components/game-player.tsx` simula todos los juegos (puntuación aleatoria cada 220 ms) y los rankings salen de `seededScores`.
La referencia `references/02-asteroids/` es un juego completo y jugable (canvas 800×600, vanilla JS, ~510 líneas) que encaja con la entrada del catálogo antes llamada ROCAS (SHOOTER, misma descripción), renombrada a ASTEROIDS (`/games/asteroids`).
SPEC 04 dejó los clientes de Supabase listos pero sin tablas; esta spec crea la primera (`scores`) y la usa para el primer juego real.

---

## Alcance

**Dentro:**

- Port de `references/02-asteroids/game.js` a TypeScript como motor independiente de React: nave, balas, asteroides (3 tamaños, división), partículas, power-up triple disparo (`3x`), vidas con invencibilidad/parpadeo, niveles, envolvimiento toroidal, `dt` limitado a 50 ms.
- Estética **idéntica a la referencia**: vectorial blanco sobre negro, llama naranja, power-up cian. Mismas constantes (`RADII`, `SPEEDS`, `POINTS`, velocidades, cooldowns, probabilidades).
- El canvas (resolución lógica 800×600) se monta dentro de `.crt-screen` (ya es 4:3) solo para ASTEROIDS, escalado por CSS al ancho del CRT.
- HUD de la plataforma (Jugador, Puntuación, Vidas, Nivel) alimentado por el estado real del motor. El canvas **no** dibuja score/nivel/vidas; sí mantiene el indicador `3x  N.Ns` del power-up.
- Controles: `←` `→` rotar, `↑` propulsar, `Espacio` disparar. `P` o `Esc` y el botón PAUSA/REANUDAR congelan el loop (overlay "EN PAUSA" existente). Flechas y Espacio no hacen scroll mientras el juego está activo; el teclado se ignora si el foco está en un `input` o el modal está abierto.
- Game over: el overlay "GAME OVER — ESPACIO PARA REINICIAR" de la referencia se elimina; se abre el modal FIN DEL JUEGO existente con la puntuación real. El canvas sigue animando partículas detrás. Espacio no reinicia.
- Botón FIN: termina la partida y abre el modal con la puntuación actual.
- JUGAR DE NUEVO reinicia el motor (score 0, vidas 3, nivel 1, 4 asteroides).
- Tabla `public.scores` genérica (con `game_id`) en Supabase: migración SQL versionada en `supabase/migrations/` y aplicada al proyecto remoto vía MCP de Supabase.
- Guardado anónimo desde una Server Action con validación de servidor. Estados en el modal: pendiente ("GUARDANDO…", botón deshabilitado), éxito ("▸ PUNTUACIÓN GUARDADA\_"), error (línea en rojo + botón para reintentar).
- Lecturas reales de ASTEROIDS (solo ASTEROIDS; el resto de juegos sigue con mock):
  - Leaderboard top 10 en `/games/asteroids`.
  - "Mejor global" en el stat-strip de `/games/asteroids`.
  - "Mejor" en la tarjeta de ASTEROIDS en `/games`.
  - Pestaña ASTEROIDS del Salón de la Fama (`/hall-of-fame`): podio + tabla top 12.
- Lecturas públicas cacheadas con `'use cache'` + `cacheTag("scores:asteroids")`, invalidadas por la Server Action al guardar.
- Estado vacío: solo datos reales. 0 filas → mensaje "SÉ EL PRIMERO EN JUGAR"; podio con huecos `—`; mejor puntuación `0`.
- Estado de error de lectura: el bloque de ranking muestra "RANKING NO DISPONIBLE" y la mejor puntuación `—`; `console.error` en servidor; la página y el juego siguen funcionando.

**Fuera de alcance (para specs futuras):**

- Portar los demás juegos (tetris, arkanoid…): siguen simulados.
- Autenticación real (Supabase Auth) y asociar puntuaciones a usuarios.
- Anti-trampas (firma de partidas, validación de score en servidor por replay, rate limit).
- Fila "TU MEJOR MARCA" con datos reales: en la pestaña ASTEROIDS se oculta.
- Contador real de "Partidas" (`plays`): sigue mock.
- Controles táctiles / soporte móvil jugable.
- Sonido.
- Cambios visuales al juego respecto a la referencia (paleta neón, glow).
- Migrar `av_scores` de `localStorage` a Supabase; los demás juegos siguen guardando en `localStorage`.
- Supabase CLI local / Docker, tipos generados (`database.types.ts`).
- Tests automatizados.

---

## Modelo de datos

### Tabla `public.scores` (migración `supabase/migrations/<timestamp>_create_scores.sql`)

```sql
create table public.scores (
  id          bigint generated always as identity primary key,
  game_id     text        not null check (game_id ~ '^[a-z0-9-]{1,40}$'),
  player_name text        not null check (char_length(btrim(player_name)) between 1 and 10),
  score       integer     not null check (score between 0 and 1000000),
  created_at  timestamptz not null default now()
);

create index scores_game_rank_idx on public.scores (game_id, score desc, created_at asc);

alter table public.scores enable row level security;

create policy "scores_select_public" on public.scores
  for select to anon, authenticated using (true);

create policy "scores_insert_public" on public.scores
  for insert to anon, authenticated with check (true); -- los CHECK de la tabla acotan los valores
```

Sin políticas de `update` ni `delete` (nadie puede modificar ni borrar desde la API).

Orden de ranking: `score desc, created_at asc` (empate → gana quien llegó antes).

### Tipos TypeScript

```ts
// lib/scores-db.ts
export type DbScore = {
  id: number;
  game_id: string;
  player_name: string;
  score: number;
  created_at: string;
};

export type ScoresResult =
  | { ok: true; rows: ScoreRow[] } // ScoreRow de lib/scores.ts; date = "DD/MM/YYYY" desde created_at
  | { ok: false };

export type BestResult = { ok: true; best: number } | { ok: false }; // best = 0 si no hay filas

export async function getTopScores(
  gameId: string,
  limit: number,
): Promise<ScoresResult>; // 'use cache' + cacheTag(`scores:${gameId}`)
export async function getBestScore(gameId: string): Promise<BestResult>; // 'use cache' + cacheTag(`scores:${gameId}`)
```

```ts
// app/games/[id]/play/actions.ts
type SaveScoreInput = { gameId: string; name: string; score: number };
type SaveScoreResult = { ok: true } | { ok: false; message: string };
export async function saveScoreAction(
  input: SaveScoreInput,
): Promise<SaveScoreResult>;
```

Validación de servidor (antes de insertar):

| Campo    | Regla                                                                      |
| -------- | -------------------------------------------------------------------------- |
| `gameId` | debe ser `"asteroids"` (único juego real); otro valor → error sin insertar |
| `name`   | `trim` + mayúsculas; 1–10 caracteres; vacío → `"INVITADO"`                 |
| `score`  | entero, `0 ≤ score ≤ 1_000_000`                                            |

### Interfaz del motor

```ts
// lib/games/asteroids/engine.ts
export type AsteroidsStats = { score: number; lives: number; level: number };

export type AsteroidsCallbacks = {
  onStats: (s: AsteroidsStats) => void; // solo cuando cambia algún valor
  onGameOver: (finalScore: number) => void;
};

export type AsteroidsGame = {
  pause(): void;
  resume(): void;
  restart(): void;
  end(): void; // FIN manual: congela la partida y dispara onGameOver
  setInputEnabled(enabled: boolean): void;
  destroy(): void; // cancela rAF y quita listeners
};

export function createAsteroidsGame(
  canvas: HTMLCanvasElement,
  cb: AsteroidsCallbacks,
): AsteroidsGame;
```

Estados internos del motor: `'playing' | 'dead' | 'paused' | 'gameover'` (la referencia tenía los tres primeros sin `paused`).

---

## Archivos

Nuevos:

- `supabase/migrations/<timestamp>_create_scores.sql` — tabla, índice, RLS y políticas.
- `lib/games/asteroids/engine.ts` — port TS del motor (clases `Bullet`, `Asteroid`, `PowerUp`, `Ship`, `Particle`, loop rAF, input propio).
- `components/games/asteroids-canvas.tsx` — Client Component: `<canvas width={800} height={600}>` a `w-full h-full`, crea/destruye el motor en `useEffect`, expone controles al reproductor (ref imperativa o props `paused`/`runId`).
- `lib/supabase/public.ts` — `createPublicClient()` con `createClient` de `@supabase/supabase-js` sin cookies, para lecturas públicas dentro de `'use cache'`.
- `lib/scores-db.ts` — `getTopScores`, `getBestScore` (formato de fecha, manejo de error → `{ ok: false }` + `console.error`).
- `app/games/[id]/play/actions.ts` — `"use server"`; `saveScoreAction` con validación, insert e invalidación del tag.

Modificados:

- `components/game-player.tsx` — si `game.id === "asteroids"`: renderiza `AsteroidsCanvas` en lugar de la arena simulada, HUD desde `onStats`, PAUSA/`P`/`Esc` → motor, FIN → `end()`, modal con guardado vía `saveScoreAction` (pendiente/éxito/error), JUGAR DE NUEVO → `restart()`. Otros juegos: sin cambios.
- `components/leaderboard.tsx` — acepta estado vacío ("SÉ EL PRIMERO EN JUGAR") y de error ("RANKING NO DISPONIBLE"); `key` por posición/id en vez de `r.name` (los nombres reales pueden repetirse).
- `app/games/[id]/page.tsx` — para `asteroids`: `getTopScores("asteroids", 10)` y `getBestScore("asteroids")`; resto igual.
- `app/games/page.tsx` + `components/library.tsx` + `components/game-card.tsx` — la página obtiene `getBestScore("asteroids")` y pasa un override de `best` (o `—` en error) a la tarjeta de ASTEROIDS.
- `app/hall-of-fame/page.tsx` + `components/hall-of-fame.tsx` — la página obtiene `getTopScores("asteroids", 12)` y la pasa como prop; la pestaña ASTEROIDS usa esos datos (podio con `—`, vacío, error) y oculta "TU MEJOR MARCA".
- `app/globals.css` — solo si hace falta una clase para estados vacío/error del ranking o la línea de error del modal.

---

## Plan de implementación

1. Leer `node_modules/next/dist/docs/` sobre `'use cache'`, `cacheTag`, `cacheLife`, `updateTag`/`revalidateTag` y Server Actions con `cacheComponents`. Elegir la API de invalidación correcta y anotarla en Decisiones si difiere de lo previsto.
2. Crear `supabase/migrations/<timestamp>_create_scores.sql` y aplicarla con la herramienta MCP `apply_migration`. Revisar `get_advisors` (security) sin alertas nuevas. Verificación: `list_tables` muestra `scores` con RLS activo.
3. Crear `lib/games/asteroids/engine.ts` portando `game.js` 1:1 (constantes, físicas, dibujo), sin HUD de score/nivel/vidas, sin overlay de game over, con pausa, `end()`, `setInputEnabled`, `destroy()` y `preventDefault` en flechas/Espacio. Verificación: `npm run build` pasa.
4. Crear `components/games/asteroids-canvas.tsx` e integrarlo en `components/game-player.tsx` para ASTEROIDS: HUD real, pausa (botón + `P`/`Esc`), FIN, game over → modal, JUGAR DE NUEVO. Guardado aún en `localStorage` provisional. Verificación manual: `/games/asteroids/play` es jugable y se comporta como la referencia.
5. Crear `lib/supabase/public.ts`, `app/games/[id]/play/actions.ts` y conectar el modal de ASTEROIDS a `saveScoreAction` (estados pendiente/éxito/error). Verificación: guardar crea una fila en `scores` (`execute_sql` de solo lectura).
6. Crear `lib/scores-db.ts` y conectar el detalle `/games/asteroids` (leaderboard + mejor global) con estados vacío y error en `leaderboard.tsx`.
7. Conectar la tarjeta de ASTEROIDS en `/games` y la pestaña ASTEROIDS de `/hall-of-fame`.
8. Verificar invalidación: guardar una puntuación nueva y comprobar que detalle, biblioteca y salón la muestran sin reiniciar el servidor.
9. `npm run lint` y `npm run build` sin errores.

---

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] La tabla `public.scores` existe en el proyecto remoto con RLS activado, políticas solo de `select` e `insert`, y el archivo de migración está versionado en `supabase/migrations/`.
- [ ] Un `insert` directo con `score = -1`, `score = 2000000` o `player_name` de 11 caracteres es rechazado por la base de datos.
- [ ] `/games/asteroids/play` muestra el canvas dentro del CRT; la nave, asteroides, balas, partículas y power-up `3x` se ven y se comportan como en `references/02-asteroids/index.html`.
- [ ] Destruir asteroides suma 20 / 50 / 100 según tamaño y el HUD React refleja puntuación, vidas (♥) y nivel reales en todo momento.
- [ ] El canvas no dibuja score, nivel ni vidas; sí muestra `3x  N.Ns` mientras el power-up está activo.
- [ ] Con el juego activo, flechas y Espacio no hacen scroll de la página.
- [ ] PAUSA, `P` y `Esc` congelan el juego y muestran "EN PAUSA"; REANUDAR o volver a pulsar continúan sin saltos (sin `dt` acumulado).
- [ ] Al perder la tercera vida se abre el modal FIN DEL JUEGO con la puntuación real; no aparece el texto "ESPACIO PARA REINICIAR" y Espacio no reinicia.
- [ ] FIN abre el modal con la puntuación actual y el juego queda congelado.
- [ ] Escribir en el input del modal (incluidos espacios) no mueve ni dispara la nave.
- [ ] GUARDAR PUNTUACIÓN muestra "GUARDANDO…" con el botón deshabilitado y, tras éxito, "▸ PUNTUACIÓN GUARDADA\_"; aparece una fila nueva en `scores` con `game_id = 'asteroids'`.
- [ ] Con Supabase inaccesible (p. ej. URL inválida en `.env.local`), guardar muestra una línea de error en rojo y permite reintentar.
- [ ] `saveScoreAction` con `gameId` distinto de `"asteroids"` o `score` fuera de rango devuelve error sin insertar.
- [ ] JUGAR DE NUEVO reinicia a puntuación 0, 3 vidas, nivel 01 y 4 asteroides grandes.
- [ ] Salir de `/games/asteroids/play` (SALIR o navegación) detiene el loop: no quedan listeners de teclado ni `requestAnimationFrame` activos.
- [ ] Los demás juegos (`/games/caida/play`, etc.) siguen con la simulación sin cambios.
- [ ] `/games/asteroids` muestra el top 10 real ordenado por puntuación desc (empate: el más antiguo primero) y "Mejor global" igual al máximo real.
- [ ] Con la tabla vacía, `/games/asteroids` muestra "SÉ EL PRIMERO EN JUGAR" y mejor global `0`; la pestaña ASTEROIDS del salón muestra el podio con `—`.
- [ ] Con error de lectura, detalle, tarjeta y salón muestran "RANKING NO DISPONIBLE" / `—` y las páginas cargan sin error 500.
- [ ] La tarjeta de ASTEROIDS en `/games` muestra la mejor puntuación real; las demás tarjetas siguen con su valor mock.
- [ ] La pestaña ASTEROIDS de `/hall-of-fame` muestra datos reales (podio + hasta 12 filas) y no muestra "TU MEJOR MARCA"; las demás pestañas siguen igual.
- [ ] Tras guardar una puntuación, recargar `/games/asteroids`, `/games` y `/hall-of-fame` la refleja sin reiniciar el servidor.
- [ ] Recargar cualquiera de estas páginas no produce errores de hidratación en consola.

---

## Decisiones

- **Sí (ajuste durante implementación):** la entrada del catálogo que antes era ROCAS (`/games/rocas`) se renombra a ASTEROIDS: `id: "asteroids"`, `title: "ASTEROIDS"`, `cover: "cover-asteroids"`. Pedido explícito del usuario: el juego se llama Asteroids. La URL `/games/rocas` deja de existir (404).
- **No:** mantener ROCAS ni añadir una entrada nueva además de la existente.
- **Sí:** canvas dentro del CRT con HUD React de la plataforma. Coherencia con el reproductor existente.
- **No:** HUD dibujado en canvas además del HUD React. Duplicado. Se conserva solo el indicador `3x`, que el HUD React no tiene.
- **No:** página aparte a pantalla completa.
- **Sí:** estética idéntica a la referencia (blanco vectorial). Decisión explícita del usuario.
- **No:** paleta neón / rediseño con `/frontend-design`. Fuera de alcance; los estados vacío/error del ranking reutilizan estilos existentes.
- **Sí:** motor en TS puro (`createAsteroidsGame`) fuera de React. El loop rAF y el estado mutable no deben vivir en estado React; React solo recibe `onStats`/`onGameOver`.
- **Sí:** el modal reemplaza el overlay de game over de la referencia; Espacio no reinicia.
- **Sí:** teclado + PAUSA (botón, `P`, `Esc`). **No:** controles táctiles.
- **Sí:** Supabase en esta spec, tabla genérica `scores` con `game_id`. Servirá a los próximos juegos sin migración nueva.
- **Sí:** inserción anónima vía Server Action con validación + CHECKs en la tabla. **No:** insert directo desde el navegador (sin validación de servidor). **No:** esperar a auth real.
- **Aceptado:** las trampas son posibles (cualquiera puede llamar a la acción con un score inventado dentro del rango). Se resolverá con auth/anti-trampas en otra spec.
- **Sí:** RLS con solo `select` e `insert` públicos; sin `update`/`delete`.
- **Sí:** lecturas con `'use cache'` + `cacheTag("scores:asteroids")` invalidado por la acción; cliente Supabase sin cookies para lecturas públicas (`cookies()` no puede usarse dentro de `'use cache'`). **No:** lectura dinámica por petición con `<Suspense>`.
- **Sí (paso 1, docs Next 16.5):** invalidación con `updateTag("scores:asteroids")` (solo en Server Actions, read-your-own-writes: la siguiente lectura espera datos frescos). **No:** `revalidateTag(tag, "max")`, que sirve datos obsoletos mientras revalida. Los errores de Supabase se lanzan dentro de la función cacheada (no se cachean) y se capturan fuera para devolver `{ ok: false }`.
- **Sí:** solo datos reales en ASTEROIDS, con estado vacío. **No:** rellenar con `seededScores`.
- **Sí:** error de lectura discreto ("RANKING NO DISPONIBLE"). **No:** fallback silencioso a mock.
- **Sí:** migración SQL versionada en `supabase/migrations/` y aplicada vía MCP. **No:** solo MCP sin archivo. **No:** Supabase CLI local (SPEC 04 lo dejó fuera).
- **Sí:** ocultar "TU MEJOR MARCA" en la pestaña ASTEROIDS. Sin auth no hay forma fiable de saber qué filas son del usuario.
- **Sí:** los demás juegos siguen simulados y guardando en `localStorage`.

---

## Riesgos

| Riesgo                                                                     | Mitigación                                                                                      |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| StrictMode/HMR monta el componente dos veces → dos loops rAF y listeners   | `destroy()` en el cleanup del `useEffect`; criterio de aceptación sobre listeners y rAF.        |
| `preventDefault` de Espacio rompe la escritura en el input del modal       | El motor ignora el teclado si `setInputEnabled(false)` o si el target es `input`/`textarea`.    |
| `'use cache'` + `cookies()` incompatibles                                  | Cliente público sin cookies (`lib/supabase/public.ts`) para lecturas.                           |
| API de invalidación distinta en Next 16.5 (`updateTag` vs `revalidateTag`) | Paso 1 del plan: leer docs locales antes de implementar.                                        |
| Spam o puntuaciones falsas agotan/ensucian la tabla                        | CHECKs de rango y longitud; aceptado hasta tener auth y anti-trampas.                           |
| Canvas escalado por CSS se ve borroso                                      | Resolución lógica 800×600 como la referencia; aceptado (estética vectorial simple).             |
| Tab en segundo plano acumula `dt` al volver                                | `dt` limitado a 50 ms como la referencia; al reanudar desde pausa se reinicia `lastTime`.       |
| Env vars de Supabase ausentes en build al prerenderizar páginas cacheadas  | `getTopScores`/`getBestScore` capturan el error y devuelven `{ ok: false }`; el build no falla. |

---

## Lo que **no** está en esta spec

- Otros juegos reales.
- Auth real y puntuaciones por usuario.
- Anti-trampas y rate limit.
- "TU MEJOR MARCA" real.
- Contador real de partidas.
- Controles táctiles, sonido, rediseño visual.
- Migrar `av_scores` de `localStorage`.
- Tests automatizados.

Cada uno de estos, si llega, va en su propia spec.
