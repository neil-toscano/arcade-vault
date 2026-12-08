# SPEC 03 — Página About y contacto por correo con Resend

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-08
> **Objetivo:** Crear la ruta `/about` idéntica a `references/home-about/about.jsx` y hacer que su formulario de contacto envíe un correo real al equipo mediante Resend desde una Server Action.

---

## Por qué existe esta spec

SPEC 02 dejó "Acerca de" en el nav visible pero sin acción y difirió la página About y su formulario.
La referencia solo simula el envío en cliente. Aquí el envío pasa a ser real: el mensaje llega al buzón del equipo vía Resend.
Los estilos del bloque `/* ===== ABOUT PAGE ===== */` ya están en `app/globals.css` (copiados en SPEC 02, idénticos a la referencia), así que esta spec no añade CSS salvo lo imprescindible para el estado de error.

---

## Alcance

**Dentro:**

- Ruta `/about`: hero (kicker "▸ ACERCA DE", título "ACERCA DE ARCADE VAULT", misión), fila de 3 highlights con iconos pixel `HEART | BROWSER | PLANT`, divisor de 24 píxeles animados y sección CONTÁCTANOS (intro + tips + formulario), copiados literalmente de `about.jsx`.
- Animación `.reveal` reutilizando `components/home/reveal.tsx`.
- Formulario con campos NOMBRE, CORREO ELECTRÓNICO y MENSAJE, y botón "▶ ENVIAR MENSAJE".
- Validación en cliente como la referencia: algún campo vacío (tras `trim`) → animación `shake`, sin llamar al servidor.
- Server Action que revalida y envía un correo con el SDK `resend` (HTML simple + texto plano).
- Estado pendiente: botón `disabled` con texto "TRANSMITIENDO…".
- Éxito: terminal VAULT-OS de la referencia con "GRACIAS, {NOMBRE}." y botón "ENVIAR OTRO MENSAJE" que limpia el formulario.
- Error (validación de servidor, env vars ausentes o fallo de Resend): terminal VAULT-OS con línea `[ERR]` en rojo y botón "REINTENTAR" que vuelve al formulario con los datos intactos.
- Nav: "Acerca de" pasa a `<Link href="/about">` en desktop y panel móvil, con estado activo en `/about`.
- Configuración por variables de entorno: `RESEND_API_KEY`, `CONTACT_FROM_EMAIL`, `CONTACT_TO_EMAIL`.
- `.env.example` versionado con las tres variables vacías.

**Fuera de alcance (para specs futuras):**

- Correo de confirmación al usuario (requiere dominio verificado en Resend).
- Anti-spam (honeypot, rate limit, captcha).
- Plantillas React Email.
- Persistir mensajes en base de datos.
- Verificar dominio propio en Resend.
- Tests automatizados.
- Cambios visuales en otras páginas.

---

## Modelo de datos

```ts
// app/about/actions.ts
type ContactInput = { name: string; email: string; msg: string };

type ContactState =
  | { status: "idle" }
  | { status: "success"; name: string }
  | { status: "error"; message: string; values: ContactInput };
```

Límites de validación en servidor:

| Campo   | Regla                                                      |
| ------- | ---------------------------------------------------------- |
| `name`  | no vacío tras `trim`, máx. 60 caracteres                   |
| `email` | no vacío, formato `algo@algo.tld` (regex simple), máx. 120 |
| `msg`   | no vacío tras `trim`, máx. 2000 caracteres                 |

Variables de entorno (`.env.local`, no versionado):

| Variable             | Uso                                | Ejemplo                   |
| -------------------- | ---------------------------------- | ------------------------- |
| `RESEND_API_KEY`     | API key de Resend                  | `re_...`                  |
| `CONTACT_FROM_EMAIL` | Remitente (`from`)                 | `onboarding@resend.dev`   |
| `CONTACT_TO_EMAIL`   | Buzón del equipo que recibe (`to`) | correo personal del dueño |

Correo enviado:

- `from`: `CONTACT_FROM_EMAIL`.
- `to`: `CONTACT_TO_EMAIL`.
- `replyTo`: correo introducido por el usuario.
- `subject`: `[Arcade Vault] Nuevo mensaje de {name}`.
- `html`: párrafos con nombre, correo y mensaje; todas las entradas escapadas (`& < > " '`); saltos de línea del mensaje → `<br>`.
- `text`: mismo contenido en texto plano.

---

## Archivos

Nuevos:

- `app/about/page.tsx` — Server Component; renderiza `About`.
- `app/about/actions.ts` — `"use server"`; `sendContact(prev: ContactState, formData: FormData): Promise<ContactState>`.
- `components/about/about.tsx` — Server Component: hero, highlights, divisor, intro de contacto; monta `Reveal` y `ContactForm`.
- `components/about/highlight-icon.tsx` — iconos pixel `HEART | BROWSER | PLANT`.
- `components/about/contact-form.tsx` — Client Component con `useActionState(sendContact, { status: "idle" })`.
- `.env.example` — las tres variables sin valor.

Modificados:

- `components/nav.tsx` — "Acerca de" → `Link` a `/about`; nueva sección activa `"about"`.
- `app/globals.css` — solo si hace falta una clase para la línea `[ERR]` en rojo (ej. `.term-body .line.error`).
- `.gitignore` — añadir `!.env.example`.
- `package.json` / `package-lock.json` — dependencia `resend`.

---

## Plan de implementación

1. Instalar `resend`; crear `.env.example` y añadir `!.env.example` a `.gitignore`. Verificación: `npm run build` pasa.
2. Crear `components/about/highlight-icon.tsx` y `components/about/about.tsx` (sin formulario aún) y `app/about/page.tsx`. Estilos inline → Tailwind cuando haya equivalente directo (como SPEC 01/02); `transitionDelay`/`animationDelay` dinámicos se mantienen inline. Verificación: `/about` coincide visualmente con la referencia salvo el formulario.
3. Actualizar `components/nav.tsx`: "Acerca de" navega a `/about` y se marca activo en esa ruta (desktop y móvil).
4. Crear `app/about/actions.ts` con validación de servidor, lectura de env vars y llamada a `resend.emails.send`. Env var ausente o `error` devuelto por Resend → `{ status: "error" }` con mensaje genérico y `console.error` en servidor (sin exponer detalles al cliente).
5. Crear `components/about/contact-form.tsx`: inputs controlados, shake en cliente si hay vacíos, `formAction` de `useActionState`, botón pendiente, terminal de éxito y terminal de error con REINTENTAR. Añadir la clase de error a `globals.css` si no existe un equivalente.
6. Montar `ContactForm` en `about.tsx`. Verificación manual con `.env.local` real: el correo llega al buzón de `CONTACT_TO_EMAIL`.
7. `npm run lint` y `npm run build` sin errores.

---

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `/about` muestra kicker, título "ACERCA DE ARCADE VAULT", misión, 3 highlights con iconos, divisor de 24 píxeles y sección CONTÁCTANOS con 3 tips.
- [ ] Las secciones `.reveal` (divisor y contacto) reciben la clase `in` al entrar en el viewport.
- [ ] Clic en "Acerca de" (desktop y panel móvil) navega a `/about` y el link queda activo.
- [ ] Enviar con algún campo vacío o solo espacios provoca `shake` y no hace petición al servidor.
- [ ] Durante el envío el botón está deshabilitado y muestra "TRANSMITIENDO…".
- [ ] Con env vars válidas, enviar el formulario hace llegar un correo a `CONTACT_TO_EMAIL` con asunto `[Arcade Vault] Nuevo mensaje de {name}`, nombre, correo y mensaje.
- [ ] Responder a ese correo apunta al correo del usuario (`replyTo`).
- [ ] Un mensaje con `<b>hola</b>` llega como texto literal, no como HTML.
- [ ] Tras éxito se muestra la terminal con "GRACIAS, {NOMBRE EN MAYÚSCULAS}."; "ENVIAR OTRO MENSAJE" vuelve al formulario vacío.
- [ ] Con `RESEND_API_KEY` inválida o ausente se muestra la terminal con línea `[ERR]` en rojo; "REINTENTAR" vuelve al formulario con los datos intactos.
- [ ] Un correo con formato inválido (ej. `abc`) enviado al servidor devuelve estado de error sin llamar a Resend.
- [ ] `RESEND_API_KEY` no aparece en el bundle de cliente (`grep` en `.next/static` vacío).
- [ ] `.env.example` está versionado; `.env.local` no.
- [ ] Recargar `/about` no produce errores de hidratación en consola.

---

## Decisiones

- **Sí:** Server Action + `useActionState`. Sin endpoint público extra; idiomático en Next 16.
- **No:** Route Handler `/api/contact`. Más código sin beneficio para un único formulario.
- **Sí:** un solo correo al equipo, con `replyTo` del usuario. Funciona con el remitente de prueba `onboarding@resend.dev`.
- **No:** correo de confirmación al usuario. Requiere dominio verificado.
- **Sí:** `from`, `to` y API key desde env vars. Pedido explícito; nada sensible en el código.
- **Sí:** HTML simple escrito a mano + `text`. Formato básico soportado nativamente por Resend.
- **No:** React Email. Dependencia extra para un correo de 3 campos.
- **No:** anti-spam. Decisión explícita del usuario.
- **Sí:** validación de servidor manual con límites. Sin librerías (descartado zod).
- **Sí:** errores mostrados en la terminal VAULT-OS en rojo con REINTENTAR. Coherente con el estilo de éxito.
- **Sí:** mensaje de error genérico al cliente; detalle solo en `console.error` del servidor. No filtrar información de la API.
- **Sí (ajuste durante implementación):** en `NODE_ENV=development` el mensaje `[ERR]` añade `DETALLE: …` (variable ausente o error devuelto por Resend) para depurar. En producción sigue siendo genérico.
- **Sí:** reutilizar `components/home/reveal.tsx`. Ya implementa el mismo `IntersectionObserver` que `about.jsx`.
- **Sí:** página como Server Component con un único Client Component (`contact-form.tsx`) además de `Reveal`. Mínimo JS en cliente.
- **Sí:** copiar textos de la referencia literalmente, en español.

---

## Riesgos

| Riesgo                                                                   | Mitigación                                                                                                    |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `onboarding@resend.dev` solo entrega al correo dueño de la cuenta Resend | `CONTACT_TO_EMAIL` debe ser ese correo; documentado en `.env.example`.                                        |
| Env vars ausentes en build o runtime                                     | Leerlas dentro de la acción (no a nivel de módulo); si faltan, estado de error.                               |
| Inyección HTML en el cuerpo del correo                                   | Escapar todas las entradas antes de interpolarlas en `html`.                                                  |
| `cacheComponents` afecta a la página o a la acción                       | Página sin datos dinámicos; revisar `node_modules/next/dist/docs/` sobre Server Actions antes de implementar. |
| Abuso del formulario (sin anti-spam) agota la cuota de Resend            | Aceptado; anti-spam en spec futura si ocurre.                                                                 |

---

## Lo que **no** está en esta spec

- Correo de confirmación al usuario.
- Anti-spam.
- React Email.
- Persistencia de mensajes.
- Dominio verificado en Resend.
- Tests automatizados.

Cada uno de estos, si llega, va en su propia spec.
