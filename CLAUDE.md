# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault: online platform to play games and compete for the highest score. Currently a fresh `create-next-app` scaffold (only `app/layout.tsx`, `app/page.tsx`, `app/globals.css`).

Workflow is Spec Driven Design via the `/spec` and `/spec-impl` skills from `Klerith/fernando-skills` (install: `npx skills@latest add Klerith/fernando-skills`). Follow those skills' conventions when planning/implementing features.

## Commands

- `npm run dev` — dev server (Turbopack)
- `npm run build` — production build (also type-checks)
- `npm run lint` — ESLint (flat config, `eslint-config-next` core-web-vitals + typescript)
- No test runner configured yet.

## SKILLS

USA SIEMPRE /frontend-design para disenar frontend

## Stack & non-obvious config

- Next.js 16.5 (App Router), React 19.3, TypeScript strict, Tailwind CSS v4.
- Next.js APIs differ from training data: read `node_modules/next/dist/docs/` (`app/`, `architecture/`, `index.md`, `llms.txt`) before writing Next code.
- `next.config.ts` enables `cacheComponents` and `partialPrefetching` — affects data fetching/caching semantics (Cache Components model); check docs before using `fetch`, dynamic APIs, or caching directives.
- Tailwind v4 is wired through a Turbopack loader (`@tailwindcss/turbopack`) on `*.css`, not PostCSS. Theme tokens live in `app/globals.css` via `@theme inline`; no `tailwind.config`.
- Layouts use the global typed `LayoutProps<"/">` helper (generated route types).
- Path alias `@/*` → repo root.
