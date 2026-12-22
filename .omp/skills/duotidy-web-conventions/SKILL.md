---
name: duotidy-web-conventions
description: Monorepo, stack and conventions for DuoTidy (apps/app, apps/landing). Use when scaffolding, adding a dependency, creating a route/component/service, configuring env URLs/domain, or touching build/CI for this repo.
---

# DuoTidy web conventions

Authoritative plan: `PLAN.md` (§1 architecture, §6 monorepo, §6.1 domain strategy). This skill is the always-needed slice.

## Structure
- Monorepo with pnpm workspaces.
- `apps/app` — Vite + React + TypeScript (strict) + PWA (`vite-plugin-pwa`). Served at APP_URL (`app.duotidy.com` later; `<project>.pages.dev` now).
- `apps/landing` — Astro SSG, zero JS by default, i18n `en` (root) + `pt-BR` (`/pt/`). Served at SITE_URL.
- `packages/domain` — pure logic (weekKey, accumulation, scoring, monthly close). No React, no Firebase imports.
- `packages/i18n` — shared catalogs and parity scripts.
- `firebase/` — `firestore.rules`, `firestore.indexes.json`.
- `.github/workflows/ci.yml` — lint, typecheck, test, i18n:check, rules:test, build.

## Non-negotiables
- No domain hardcoded anywhere: use `SITE_URL`, `APP_URL`, `PUBLIC_APP_URL` from env/config. Changing domain = config only.
- State: Firestore `onSnapshot` + React contexts. No Redux/React Query at MVP.
- Auth/data: Firebase Spark (Auth email/password, Firestore). No backend, no Cloud Functions at MVP.
- Styling: CSS tokens + CSS Modules. No UI kit, no Tailwind.
- App routes: SPA; landing links out to `APP_URL`. Landing alone is indexed (`noindex` on app subdomain and staging).
- Source of truth for product rules: `PLAN.md`. Do not re-derive behavior from the legacy Expo app.

## Env
Follow `apps/app/.env.example` shape; never commit secrets. `VITE_FIREBASE_*` in app, `PUBLIC_*` / `SITE_URL` in landing.

## Reference
- Architecture table and rejected options: `PLAN.md` §1.
- Domain/URL migration: `PLAN.md` §6.1.
