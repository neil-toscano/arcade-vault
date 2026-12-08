# SPEC 04 — Configuración base de Supabase

> **Estado:** Aprobado
> **Depende de:** —
> **Fecha:** 2026-12-08
> **Objetivo:** Dejar configurados los clientes de Supabase (navegador, servidor y proxy de sesión) y una ruta `/api/health` que confirme la conexión, sin crear tablas ni autenticación.

---

## Por qué existe esta spec

Las siguientes specs (lógica de juegos, puntuaciones, auth) necesitan un cliente de Supabase listo en cliente y servidor.
Separar la infraestructura evita mezclarla con decisiones de esquema o auth.
Las dependencias (`@supabase/ssr`, `@supabase/supabase-js`) y las variables de entorno ya existen; falta el código que las use.

---

## Alcance

**Dentro:**

- `lib/supabase/env.ts`: lectura centralizada de `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` con error claro si faltan.
- `lib/supabase/client.ts`: `createClient()` con `createBrowserClient` de `@supabase/ssr` para Client Components.
- `lib/supabase/server.ts`: `createClient()` async con `createServerClient` y `cookies()` de `next/headers` para Server Components, Server Actions y Route Handlers.
- `lib/supabase/proxy.ts`: `updateSession(request)` que refresca cookies de sesión.
- `proxy.ts` en la raíz: llama a `updateSession`; matcher que excluye estáticos e imágenes.
- `app/api/health/route.ts`: `GET` que hace ping a Supabase y devuelve JSON.
- `.env.example`: bloque Supabase con las dos variables públicas vacías.

**Fuera de alcance (para specs futuras):**

- Tablas, migraciones, RLS, seeds.
- Supabase Auth (login, registro, OAuth) y reemplazo del login mock de `localStorage`.
- Tipos generados (`database.types.ts`).
- Protección de rutas o redirecciones en el proxy.
- Clave `service_role` / secret key y cliente admin.
- Supabase CLI local, Docker, carpeta `supabase/`.
- Cambios en UI o en `lib/storage.ts`.
- Tests automatizados.

---

## Modelo de datos

Esta spec no introduce estructuras de datos ni tablas.

Variables de entorno (`.env.local`, no versionado):

| Variable                               | Uso                                  | Expuesta al cliente |
| -------------------------------------- | ------------------------------------ | ------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | URL del proyecto                     | Sí                  |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_…`) | Sí                  |

`SUPABASE_DB_PASSWORD` sigue en `.env.local` pero Next no la usa ni se documenta en `.env.example`.

Respuesta de `/api/health`:

```ts
type HealthResponse =
  | { ok: true; supabase: "up" } // HTTP 200
  | { ok: false; supabase: "down"; error: string }; // HTTP 503
```

---

## Archivos

Nuevos:

- `lib/supabase/env.ts` — `getSupabaseEnv(): { url: string; key: string }`; lanza `Error` si falta alguna.
- `lib/supabase/client.ts` — `createClient()` (browser).
- `lib/supabase/server.ts` — `async createClient()` (server); `setAll` en `try/catch` porque Server Components no pueden escribir cookies.
- `lib/supabase/proxy.ts` — `updateSession(request: NextRequest): Promise<NextResponse>`; llama `supabase.auth.getClaims()` para refrescar el token.
- `proxy.ts` — `export async function proxy(request)` + `config.matcher`.
- `app/api/health/route.ts` — `GET`.

Modificados:

- `.env.example` — bloque `# Supabase` con las dos variables.

---

## Plan de implementación

1. Leer `node_modules/next/dist/docs/` sobre `proxy.ts` (`app/api-reference/file-conventions/proxy.md`), `cookies()` y Route Handlers con `cacheComponents`. Consultar la skill `supabase` para el patrón actual de `@supabase/ssr` en Next.
2. Actualizar `.env.example` y crear `lib/supabase/env.ts`. Verificación: `npm run build` pasa.
3. Crear `lib/supabase/client.ts` y `lib/supabase/server.ts`. Verificación: `npm run build` pasa.
4. Crear `lib/supabase/proxy.ts` y `proxy.ts` con matcher que excluye `_next/static`, `_next/image`, `favicon.ico` e imágenes. Verificación: `npm run dev`, navegar `/`, `/games`, `/about` sin errores.
5. Crear `app/api/health/route.ts`: ping a `${url}/auth/v1/health` con header `apikey`; sin caché (dinámico). Faltan env vars o respuesta no OK → 503 con `error`. Verificación: `curl localhost:3000/api/health` → 200 `{ "ok": true, "supabase": "up" }`.
6. `npm run lint` y `npm run build` sin errores.

---

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `GET /api/health` con env vars válidas devuelve 200 y `{"ok":true,"supabase":"up"}`.
- [ ] Con `NEXT_PUBLIC_SUPABASE_URL` vacía, `GET /api/health` devuelve 503 y `ok: false` sin tumbar el servidor.
- [ ] Dos llamadas seguidas a `/api/health` hacen dos pings reales (no respuesta cacheada).
- [ ] `/`, `/games`, `/games/caida`, `/about`, `/login`, `/hall-of-fame` cargan igual que antes con el proxy activo.
- [ ] Peticiones a `/_next/static/*` no pasan por el proxy (matcher).
- [ ] `import { createClient } from "@/lib/supabase/client"` compila en un Client Component y `@/lib/supabase/server` en un Server Component.
- [ ] `.env.example` contiene `NEXT_PUBLIC_SUPABASE_URL=` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=` vacías; `.env.local` sigue sin versionar.
- [ ] Ningún archivo nuevo usa `SUPABASE_DB_PASSWORD` ni una service role key.

---

## Decisiones

- **Sí:** solo infraestructura, sin tablas, auth ni schema. Decisión explícita del usuario.
- **Sí:** `@supabase/ssr` con clientes separados browser/server. Patrón oficial para App Router y cookies.
- **Sí:** publishable key (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`). Ya está en `.env.local`; sustituye a la anon key legacy.
- **Sí:** `proxy.ts` con `updateSession` ya ahora. Pedido del usuario; deja lista la spec de auth. No redirige ni protege rutas.
- **Sí:** `getClaims()` en el proxy en vez de `getSession()`. Valida el JWT; recomendación actual de Supabase.
- **Sí:** `/api/health` versionada en el repo. Pedido del usuario; verificación repetible sin tablas.
- **Sí:** ping a `/auth/v1/health`. Funciona con la BD vacía y prueba URL + key reales.
- **No:** consulta SQL de prueba. No hay tablas.
- **No:** tipos generados. Sin tablas no aportan nada; llegan con la primera spec de esquema.
- **No:** carpeta `supabase/` ni CLI local. El usuario gestiona el proyecto vía MCP.
- **No:** `SUPABASE_DB_PASSWORD` en `.env.example`. Next no la usa.
- **Sí:** env vars leídas dentro de funciones (no a nivel de módulo). Evita fallos de build si faltan.

---

## Riesgos

| Riesgo                                                | Mitigación                                                                             |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `cacheComponents` cachea el `GET` de `/api/health`    | Leer docs de Route Handlers en Next 16; forzar dinámico (p.ej. `connection()`).        |
| API de `proxy.ts` distinta a `middleware.ts` conocido | Leer `file-conventions/proxy.md` y `messages/proxy-new-signature.md` antes del paso 4. |
| El proxy añade latencia a cada request                | Matcher restrictivo; `getClaims()` sin sesión no hace llamada de red.                  |
| `cookies().set` lanza en Server Components            | `try/catch` en `setAll` de `server.ts`; el proxy se encarga del refresco.              |

---

## Lo que **no** está en esta spec

- Tablas, migraciones, RLS.
- Supabase Auth y sustitución del login mock.
- Tipos generados.
- Protección de rutas.
- Cliente admin / service role.

Cada uno de estos, si llega, va en su propia spec.
