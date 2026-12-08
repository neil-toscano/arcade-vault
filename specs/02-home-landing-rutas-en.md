# SPEC 02 — Home landing y rutas en inglés

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-08
> **Objetivo:** Sustituir la Biblioteca en `/` por la landing Home de `references/home-about/`, mover la Biblioteca a `/games` y pasar todas las rutas de juego y salón a inglés.

---

## Por qué existe esta spec

Hoy `/` muestra la Biblioteca directamente. La nueva referencia (`references/home-about/home.jsx`) define una landing de presentación que debe ser la puerta de entrada.
La Biblioteca pasa a `/games` y, para mantener las URLs coherentes en inglés, el resto de rutas se renombra (`/juegos` → `/games`, `/jugar` → `/play`, `/salon` → `/hall-of-fame`).
Los textos visibles siguen en español.

---

## Alcance

**Dentro:**

- Ruta `/` — Home: hero con siluetas pixel flotantes, eyebrow "INSERTA UNA MONEDA", título en 3 líneas, CTAs, indicador "DESLIZA"; secciones `// 01` ¿POR QUÉ ARCADE VAULT? (4 feature cards con iconos SVG), `// 02` JUEGOS DISPONIBLES AHORA (mini-rail con los 6 primeros de `GAMES`), stats, `// 03` ACTIVIDAD EN VIVO (ticker + top jugadores), `// 04` PRECIOS (tarjeta + FAQ) y CTA final.
- Animación de aparición al hacer scroll (`.reveal` → `.in` con `IntersectionObserver`), como la referencia.
- Ruta `/games` — Biblioteca existente (`Library`), sin cambios visuales.
- Renombrado de rutas: `/juegos/[id]` → `/games/[id]`, `/juegos/[id]/jugar` → `/games/[id]/play`, `/salon` → `/hall-of-fame`. `/login` no cambia.
- Las rutas viejas (`/juegos`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/salon`) dejan de existir y muestran la 404 temática.
- Nav con 4 links: Inicio, Biblioteca, Salón de la Fama, Acerca de (desktop y panel móvil). "Acerca de" es visible pero **no navega** (sin `href`, sin acción).
- Actualizar todos los enlaces internos a las nuevas rutas.
- Añadir a `app/globals.css` los estilos nuevos de `references/home-about/styles.css` (bloque `/* ===== HOME PAGE ===== */` en adelante; el diff con `references/templates/styles.css` es solo aditivo).

**Fuera de alcance (para specs futuras):**

- Página About / Acerca de y formulario de contacto (`about.jsx`): spec propia. Sus estilos pueden copiarse ya si vienen en el mismo bloque, pero no se crea ruta ni componente.
- Datos reales en el Home: actividad, top jugadores y stats son textos fijos de la referencia.
- Redirecciones de URLs viejas.
- Traducir textos visibles al inglés.
- Cambios visuales en Biblioteca, Detalle, Reproductor, Acceso o Salón.
- Tests automatizados.

---

## Modelo de datos

No introduce estructuras nuevas en `lib/`. Los datos del Home son constantes locales del componente, copiadas literalmente de `home.jsx`:

```ts
// components/home/* — constantes locales
type Feature = {
  icon: "GAMEPAD" | "FREE" | "TROPHY" | "ROCKET";
  title: string;
  desc: string;
  color: GameColor;
};
type Stat = { n: string; u: string; s: string }; // "12+", "JUEGOS", "Y CONTANDO"
type TickRow = { p: string; g: string; s: number; t: string; c: GameColor };
type TopRow = { r: number; p: string; s: number };
```

- Mini-rail: `GAMES.slice(0, 6)` de `lib/games.ts`.
- Puntuaciones formateadas con `formatScore` de `lib/scores.ts` (sustituye `toLocaleString("es-ES")` de la referencia).

---

## Archivos

Nuevos:

- `app/games/page.tsx` — renderiza `Library`.
- `components/home/home.tsx` (Server Component) — todas las secciones del Home.
- `components/home/floating-silhouettes.tsx` — SVGs decorativos del hero.
- `components/home/feature-icon.tsx` — iconos pixel `GAMEPAD | FREE | TROPHY | ROCKET`.
- `components/home/reveal.tsx` (client) — `useEffect` con `IntersectionObserver` que añade `.in` a `.reveal`; no renderiza nada (o envuelve hijos).

Movidos/renombrados (contenido actualizado a las nuevas rutas):

- `app/juegos/[id]/page.tsx` → `app/games/[id]/page.tsx` (`PageProps<"/games/[id]">`).
- `app/juegos/[id]/jugar/page.tsx` → `app/games/[id]/play/page.tsx` (`PageProps<"/games/[id]/play">`).
- `app/salon/page.tsx` → `app/hall-of-fame/page.tsx`.

Modificados:

- `app/page.tsx` — renderiza `Home` en lugar de `Library`.
- `app/globals.css` — añade estilos del Home.
- `components/nav.tsx` — 4 links, nueva lógica de activo, rutas nuevas.
- `components/game-card.tsx` — `href` a `/games/${id}`.
- `components/game-player.tsx` — SALIR → `/games/${id}`; botón de vuelta al vault → `/games`.
- `components/hall-of-fame.tsx` — botón de vuelta → `/games`.
- `app/not-found.tsx` — VOLVER AL VAULT → `/games`.
- Detalle (`app/games/[id]/page.tsx`) — JUGAR AHORA → `/games/${id}/play`; VOLVER AL VAULT → `/games`.

Eliminados: `app/juegos/`, `app/salon/`.

---

## Enlaces del Home

| Elemento               | Destino         |
| ---------------------- | --------------- |
| ▶ EXPLORAR JUEGOS      | `/games`        |
| ✦ CREAR CUENTA         | `/login`        |
| Mini-card              | `/games/[id]`   |
| VER TODOS LOS JUEGOS → | `/games`        |
| VER SALÓN →            | `/hall-of-fame` |
| EMPEZAR GRATIS →       | `/login`        |
| INSERTAR MONEDA →      | `/games`        |

Todos con `next/link` (los `<button onClick>` de la referencia pasan a `<Link className="btn ...">`).

Nav — link activo:

| Ruta                                        | Activo                                 |
| ------------------------------------------- | -------------------------------------- |
| `/`                                         | Inicio                                 |
| `/games`, `/games/[id]`, `/games/[id]/play` | Biblioteca                             |
| `/hall-of-fame`                             | Salón de la Fama                       |
| `/login`                                    | (panel móvil: Iniciar Sesión / Cuenta) |

---

## Plan de implementación

1. Crear `app/games/page.tsx` con `Library`. Verificación: `/games` muestra la Biblioteca; `/` sigue igual.
2. Mover `app/juegos/[id]` → `app/games/[id]` y `jugar` → `play`; actualizar `PageProps`, `generateStaticParams` y enlaces internos (detalle, `game-card`, `game-player`). Borrar `app/juegos/`. Verificación: `npm run build` pasa (tipos de ruta regenerados); `/games/caida` y `/games/caida/play` funcionan.
3. Mover `app/salon` → `app/hall-of-fame`; actualizar enlaces de vuelta (`hall-of-fame.tsx`, `not-found.tsx`, `game-player.tsx`) a `/games`. Borrar `app/salon/`.
4. Actualizar `components/nav.tsx`: links Inicio (`/`), Biblioteca (`/games`), Salón (`/hall-of-fame`), Acerca de (elemento no navegable con la misma clase de link) en desktop y panel móvil; nueva función de activo según la tabla. Verificación: activo correcto en cada ruta.
5. Añadir a `app/globals.css` los estilos nuevos de `references/home-about/styles.css`.
6. Crear `components/home/floating-silhouettes.tsx`, `feature-icon.tsx`, `reveal.tsx` y `home.tsx` portando `home.jsx` (estilos inline → Tailwind cuando haya equivalente directo, como en SPEC 01; los `transitionDelay`/`width` dinámicos se mantienen inline).
7. Cambiar `app/page.tsx` para renderizar `Home`. Verificación: `/` coincide visualmente con la referencia.
8. `npm run lint` y `npm run build` sin errores; revisión manual de todos los criterios.

---

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `/` muestra el Home: hero con título "EL ARCADE / CLÁSICO ESTÁ / DE VUELTA", siluetas flotantes, secciones `// 01` a `// 04` y CTA final "¿LISTO PARA JUGAR?".
- [ ] Las secciones `.reveal` aparecen (clase `in`) al entrar en el viewport al hacer scroll.
- [ ] El mini-rail muestra 6 juegos; clic en uno navega a `/games/[id]`.
- [ ] Cada botón del Home navega al destino de la tabla "Enlaces del Home".
- [ ] Ticker y top jugadores muestran puntuaciones en formato `es-ES` (ej. `184.220`).
- [ ] `/games` muestra la Biblioteca con 8 tarjetas, buscador y chips funcionando igual que antes.
- [ ] Clic en una tarjeta navega a `/games/[id]`; JUGAR AHORA a `/games/[id]/play`; SALIR del reproductor a `/games/[id]`.
- [ ] VOLVER AL VAULT (detalle y 404) navega a `/games`.
- [ ] `/hall-of-fame` muestra el Salón de la Fama.
- [ ] `/juegos`, `/juegos/caida`, `/juegos/caida/jugar` y `/salon` muestran la 404 temática.
- [ ] `/games/no-existe` muestra la 404 temática.
- [ ] El nav muestra Inicio, Biblioteca, Salón de la Fama y Acerca de en desktop y panel móvil.
- [ ] Clic en "Acerca de" no cambia la URL ni produce errores.
- [ ] Link activo: Inicio en `/`; Biblioteca en `/games/*`; Salón en `/hall-of-fame`.
- [ ] No quedan referencias a `/juegos`, `/jugar` ni `/salon` en `app/` ni `components/` (`grep` vacío).
- [ ] Recargar `/` no produce errores de hidratación en consola.

---

## Decisiones

- **Sí:** `/` = Home landing; Biblioteca en `/games`. Pedido explícito.
- **Sí:** rutas en inglés (`/games`, `/games/[id]/play`, `/hall-of-fame`); textos visibles en español. Coherencia de URLs.
- **No:** mezclar `/games` con `/juegos/[id]`. Árbol de URLs incoherente.
- **No:** redirecciones de rutas viejas. Proyecto sin usuarios reales; 404 es suficiente.
- **Sí:** "Acerca de" en el nav, visible pero sin acción. La página llega en otra spec.
- **No:** ruta `/about` ni formulario de contacto en esta spec. Alcance separado.
- **Sí:** datos del Home como texto fijo de la referencia. Sin integración con `av_scores` ni `seededScores`.
- **Sí:** Home como Server Component con un único Client Component (`reveal.tsx`) para el `IntersectionObserver`. Mínimo JS en cliente.
- **Sí:** botones de navegación como `<Link className="btn">`. Prefetch y semántica de enlace.
- **Sí:** enlaces "VOLVER AL VAULT" apuntan a `/games`. Su significado es volver a la Biblioteca.
- **Sí:** tras login/invitado `auth-form` sigue navegando a `/` (ahora el Home). Sin cambio de comportamiento.
- **Sí:** copiar los estilos de la referencia tal cual a `globals.css`, como en SPEC 01.

---

## Riesgos

| Riesgo                                                                           | Mitigación                                                                   |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Tipos de ruta generados (`PageProps<"/juegos/...">`) quedan obsoletos            | Actualizar los literales al mover; `npm run build` regenera y valida.        |
| `.reveal` oculta contenido si el JS no se ejecuta o el observer falla            | Mantener comportamiento de la referencia; verificar en criterio de scroll.   |
| Selectores del CSS nuevo colisionan con clases existentes (`.kicker`, `.stat-*`) | El diff es aditivo; revisar visualmente Detalle y Salón tras el paso 5.      |
| Enlace interno olvidado apunta a ruta vieja → 404                                | Criterio con `grep` sin coincidencias de `/juegos`, `/jugar`, `/salon`.      |
| `formatScore` en Server Component difiere del cliente                            | Ya resuelto en SPEC 01 (ICU completo en Node); verificar hidratación en `/`. |

---

## Lo que **no** está en esta spec

- Página Acerca de y formulario de contacto.
- Datos reales o dinámicos en el Home.
- Redirecciones de URLs antiguas.
- Traducción de textos al inglés.
- Tests automatizados.

Cada uno de estos, si llega, va en su propia spec.
