# SPEC 01 — MVP visual: pantallas de Arcade Vault

> **Estado:** IMplementado
> **Depende de:** —
> **Fecha:** 2026-12-08
> **Objetivo:** Portar a Next.js App Router las cinco pantallas de `references/templates/` (Biblioteca, Detalle, Reproductor, Acceso y Salón de la Fama) con datos mock y sin ningún juego real.

---

## Por qué existe esta spec

La referencia es un prototipo SPA (React UMD + Babel en el navegador) que navega con estado en el hash y monta todo en cliente.
El MVP debe conservar el aspecto 1:1 pero usar las convenciones de Next 16: rutas reales, Server Components por defecto y Client Components solo donde hay interacción.
`app/globals.css` ya contiene todo `styles.css` de la referencia, así que esta spec no toca estilos globales salvo lo imprescindible.

---

## Alcance

**Dentro:**

- Layout común: fondo (`.av-bg`, `.av-noise` ya existen), `Nav` (desktop + panel móvil), `<main className="av-main">` y footer.
- Ruta `/` — Biblioteca: hero, buscador por nombre, chips de categoría (`TODOS`, `ARCADE`, `PUZZLE`, `SHOOTER`, `VERSUS`), grid de tarjetas con efecto tilt, estado vacío "NO HAY RESULTADOS".
- Ruta `/juegos/[id]` — Detalle: portada, tags, descripción larga, stat-strip, botones JUGAR AHORA / VOLVER AL VAULT, leaderboard top 10 mock.
- Ruta `/juegos/[id]/jugar` — Reproductor simulado: HUD (jugador, puntuación, vidas, nivel), arena CSS animada dentro del CRT, puntuación que sube sola, PAUSA/REANUDAR, FIN, SALIR, modal FIN DEL JUEGO con guardar puntuación y JUGAR DE NUEVO.
- Ruta `/login` — Acceso: tabs INICIAR SESIÓN / CREAR CUENTA, campos usuario/correo/contraseña, JUGAR COMO INVITADO, botones GOOGLE/GITHUB sin acción.
- Ruta `/salon` — Salón de la Fama: tabs por juego, podio top 3, tabla de 12 filas, fila "TU MEJOR MARCA" si hay usuario.
- Página 404 temática (`app/not-found.tsx`) para rutas inexistentes y para `id` de juego inválido.
- Sesión mock en `localStorage` (`av_user`) y guardado de puntuaciones en `localStorage` (`av_scores`).
- Elementos decorativos de la referencia incluidos sin función: `CRÉDITOS · 03`, botones sociales, footer `v2.6.0`.

**Fuera de alcance (para specs futuras):**

- Cualquier juego real o lógica de juego (colisiones, input de teclado, canvas).
- Autenticación real, backend, base de datos o API.
- Mostrar las puntuaciones guardadas en `av_scores` dentro de Detalle o Salón.
- Validación de formularios más allá de lo que hace la referencia.
- Menú desplegable de usuario (el clic en el nombre cierra sesión directamente).
- Sistema de créditos funcional.
- Rediseño visual: se replica la referencia; `/frontend-design` solo se usa para lo que la referencia no cubre (404).
- Tests automatizados (no hay test runner configurado).

---

## Modelo de datos

Todo es mock estático o `localStorage`. Los datos se copian literalmente de `references/templates/data.jsx`.

```ts
// lib/games.ts
export type GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type GameColor = "cyan" | "magenta" | "yellow" | "green";

export type Game = {
  id: string; // slug usado en la URL: "bloque-buster", "caida", ...
  title: string;
  short: string;
  long: string;
  cat: GameCategory;
  cover: string; // clase CSS: "cover-bricks", "cover-tetro", ...
  color: GameColor;
  best: number;
  plays: string; // "12.4K"
};

export const GAMES: Game[]; // 8 juegos de data.jsx
export const CATS: readonly ["TODOS", ...GameCategory[]];
export function getGame(id: string): Game | undefined;
```

```ts
// lib/scores.ts
export type ScoreRow = {
  rank: number;
  name: string;
  score: number;
  date: string;
}; // date "DD/MM/2026"
export function seededScores(seed: number, count?: number): ScoreRow[]; // mismo algoritmo LCG que data.jsx
export function formatScore(n: number): string; // toLocaleString("es-ES")
```

```ts
// lib/storage.ts — claves sin versionar, iguales a la referencia
type StoredUser = { name: string }; // clave "av_user"
type StoredScore = { game: string; score: number; name: string; at: number }; // clave "av_scores" (array)
```

Semillas (idénticas a la referencia para que los rankings coincidan):

- Detalle: `seededScores(id.length * 17 + 3, 10)`.
- Salón: `seededScores(id.length * 23 + 7, 12)`.
- Fila "tú" en Salón: rango `8 + (id.length % 4)`, puntuación `rows[5].score - 2400`, fecha fija `11/05/2026`.

---

## Archivos

Nuevos:

- `lib/games.ts`, `lib/scores.ts`, `lib/storage.ts`
- `components/user-provider.tsx` (client) — contexto `{ user, login, logout }` sobre `av_user`.
- `components/nav.tsx` (client) — usa `usePathname()` para el link activo y `useUser()`.
- `components/footer.tsx`
- `components/game-card.tsx` (client) — tilt con `onMouseMove`.
- `components/library.tsx` (client) — búsqueda + chips + grid.
- `components/leaderboard.tsx`
- `components/game-player.tsx` (client) — HUD, CRT, simulación y modal.
- `components/auth-form.tsx` (client)
- `components/hall-of-fame.tsx` (client) — tabs, podio, tabla.
- `app/juegos/[id]/page.tsx`, `app/juegos/[id]/jugar/page.tsx`, `app/login/page.tsx`, `app/salon/page.tsx`, `app/not-found.tsx`

Modificados:

- `app/layout.tsx` — envuelve con `UserProvider`, añade `Nav`, `<main className="av-main">` y `Footer`.
- `app/page.tsx` — renderiza `Library` (y deja de envolver en `<main>`).

---

## Plan de implementación

1. Crear `lib/games.ts` y `lib/scores.ts` con los datos y `seededScores` portados a TypeScript. Verificación: `npm run build` pasa.
2. Crear `lib/storage.ts` y `components/user-provider.tsx`. Leer `localStorage` solo tras montar (o con `useSyncExternalStore` con snapshot de servidor `null`) para evitar errores de hidratación.
3. Crear `components/nav.tsx` y `components/footer.tsx`; integrarlos en `app/layout.tsx` junto a `UserProvider` y `<main className="av-main">`. Verificación: el nav aparece en `/`, el hamburguesa abre/cierra el panel en <840px.
4. Crear `components/game-card.tsx` y `components/library.tsx`; actualizar `app/page.tsx`. Verificación: filtrar por "caí" muestra solo CAÍDA; chip PUZZLE muestra 1 juego; búsqueda sin coincidencias muestra estado vacío.
5. Crear `components/leaderboard.tsx` y `app/juegos/[id]/page.tsx` (Server Component, `generateStaticParams` con los 8 ids, `notFound()` si `getGame` devuelve `undefined`). Consultar `node_modules/next/dist/docs/` sobre `params` asíncronos y `cacheComponents` antes de escribirla.
6. Crear `app/not-found.tsx` con estética de la referencia (título pixel magenta + botón VOLVER AL VAULT).
7. Crear `components/game-player.tsx` y `app/juegos/[id]/jugar/page.tsx`: simulación de puntuación cada 220 ms, subida de nivel, pausa, FIN, modal con input de iniciales (mayúsculas, máx 10) y guardado en `av_scores`.
8. Crear `components/auth-form.tsx` y `app/login/page.tsx`: submit llama `login({ name })` (mayúsculas, máx 10, por defecto `PLAYER1`) y navega a `/`; INVITADO llama `logout()` y navega a `/`.
9. Crear `components/hall-of-fame.tsx` y `app/salon/page.tsx`: tabs por juego, podio en orden 02-01-03, tabla con animación `rise` escalonada, fila del usuario si hay sesión.
10. Sustituir los `style={{...}}` inline de la referencia por utilidades Tailwind del tema (`text-ink-faint`, `font-pixel`, etc.) donde exista equivalente directo. Verificación: `npm run lint` y `npm run build` sin errores.

---

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `/` muestra 8 tarjetas con portada CSS, categoría, descripción corta, mejor puntuación en formato `es-ES` y botón JUGAR.
- [ ] Escribir en el buscador filtra por título sin distinguir mayúsculas.
- [ ] Cada chip de categoría filtra el grid; `TODOS` muestra los 8 juegos.
- [ ] Una combinación sin resultados muestra "NO HAY RESULTADOS".
- [ ] Clic en una tarjeta o en JUGAR navega a `/juegos/[id]`.
- [ ] `/juegos/caida` muestra título, tags, descripción larga, stat-strip y un leaderboard de 10 filas con top 3 en oro/plata/bronce.
- [ ] `/juegos/no-existe` muestra la página 404 temática.
- [ ] JUGAR AHORA navega a `/juegos/[id]/jugar`; VOLVER AL VAULT navega a `/`.
- [ ] En el Reproductor la puntuación aumenta sola; PAUSA la detiene y muestra "EN PAUSA"; REANUDAR la continúa.
- [ ] FIN abre el modal con la puntuación final; GUARDAR PUNTUACIÓN añade una entrada a `localStorage["av_scores"]` y muestra "▸ PUNTUACIÓN GUARDADA\_".
- [ ] JUGAR DE NUEVO reinicia puntuación a 0, vidas a 3 y nivel a 01; SALIR navega al Detalle del juego.
- [ ] En `/login`, enviar el formulario con usuario `px_kai` guarda `{"name":"PX_KAI"}` en `av_user`, navega a `/` y el nav muestra `PX_KAI ▾`.
- [ ] Clic en `PX_KAI ▾` borra `av_user` y el nav vuelve a mostrar "Iniciar Sesión".
- [ ] La tab CREAR CUENTA muestra el campo de correo; INICIAR SESIÓN lo oculta.
- [ ] `/salon` muestra una tab por juego, podio 02-01-03 y tabla de 12 filas; cambiar de tab cambia los datos.
- [ ] Con sesión iniciada, `/salon` muestra la fila "TU MEJOR MARCA EN {TÍTULO}" con el nombre del usuario; sin sesión no aparece.
- [ ] El link activo del nav es "Biblioteca" en `/`, `/juegos/[id]` y `/juegos/[id]/jugar`, y "Salón de la Fama" en `/salon`.
- [ ] Con ancho <840px los links del nav se ocultan y el botón ≡ abre el panel lateral.
- [ ] Recargar cualquier página con sesión iniciada mantiene al usuario y no produce errores de hidratación en la consola.
- [ ] Comparadas lado a lado con `references/templates/Arcade Vault.html`, las cinco pantallas tienen la misma estructura, textos y colores.

---

## Decisiones

- **Sí:** rutas reales del App Router (`/`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/login`, `/salon`). URLs compartibles y aprovechan Server Components.
- **No:** SPA con estado en el hash como la referencia. Desaprovecha Next y rompe el historial nativo.
- **Sí:** reusar las clases de `app/globals.css` ya portadas. Fidelidad 1:1 con el menor riesgo.
- **No:** migrar todos los estilos a utilidades Tailwind. Mucho trabajo y riesgo de desviación visual; Tailwind solo reemplaza estilos inline.
- **Sí:** Reproductor simulado (puntuación automática, arena CSS). Permite validar HUD, pausa y modal sin juego real.
- **No:** placeholder estático en el Reproductor. Dejaría sin probar el flujo de fin de partida.
- **Sí:** sesión y puntuaciones mock en `localStorage` con las claves de la referencia (`av_user`, `av_scores`). Sin backend en el MVP.
- **No:** versionar las claves de `localStorage`. Son datos desechables hasta que exista auth real.
- **Sí:** rankings solo con `seededScores`. Integrar puntuaciones reales es otra spec.
- **Sí:** incluir elementos decorativos sin acción (créditos, botones sociales, footer). Fidelidad visual.
- **Sí:** `notFound()` con 404 temática para ids inválidos. La referencia devolvía `null` (pantalla en blanco).
- **Sí:** clic en el nombre de usuario cierra sesión directamente, como la referencia.
- **No:** dropdown de usuario. Componente nuevo fuera del alcance del MVP.
- **Sí:** estado de usuario en un Context (`UserProvider`) en el layout. Nav, Reproductor, Acceso y Salón lo comparten.

---

## Riesgos

| Riesgo                                                              | Mitigación                                                                                        |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Error de hidratación al leer `localStorage` durante el render       | Leer solo en cliente tras montar o con `useSyncExternalStore` y snapshot de servidor `null`.      |
| `cacheComponents` cambia la semántica de rutas dinámicas y `params` | Leer `node_modules/next/dist/docs/` antes del paso 5; usar `generateStaticParams` con los 8 ids.  |
| `toLocaleString("es-ES")` distinto entre servidor y cliente         | Centralizar en `formatScore`; Node incluye ICU completo, verificar en el criterio de hidratación. |
| `setInterval` del Reproductor sigue activo al salir de la ruta      | Limpiar el intervalo en el cleanup del `useEffect`.                                               |
| `globals.css` desactiva el preflight de Tailwind                    | Mantenerlo así; la referencia depende de los estilos por defecto del navegador.                   |

---

## Lo que **no** está en esta spec

- Juegos reales o cualquier lógica de juego.
- Autenticación real, backend o base de datos.
- Puntuaciones guardadas visibles en rankings.
- Dropdown de usuario y sistema de créditos funcional.
- Rediseño visual respecto a la referencia.
- Tests automatizados.

Cada uno de estos, si llega, va en su propia spec.
