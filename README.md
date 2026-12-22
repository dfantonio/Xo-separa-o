# DuoTidy

Web PWA (mobile-first) para casais dividirem as tarefas da casa, pontuar por dificuldade e competir num ranking mensal. Sucessor web do app Expo `Xô Separação` (cópia local em `legacy/`, gitignored, e no histórico do git).

- **Landing (indexável):** https://duotidy-landing.web.app — EN na raiz, PT-BR em `/pt/`
- **App (noindex):** https://duotidy-app.web.app
- **Repositório:** `dfantonio/Xo-separa-o` (branch de trabalho: `main`; este trabalho web vive em branch própria)
- **Firebase projeto:** `duotidy-997d4` (plano Spark, sem cartão) — Firestore `southamerica-east1`

Status: **MVP lançável (Etapas 0–12 concluídas)**. Plano completo, decisões e backlog em [`PLAN.md`](PLAN.md). Operação/deploy em [`docs/RUNBOOK.md`](docs/RUNBOOK.md). Checklist de lançamento, limites e KPIs em [`docs/LAUNCH.md`](docs/LAUNCH.md).

## O que já funciona

- **Auth** Firebase e-mail/senha: cadastro, login, verificação de e-mail, esqueci/redefinir senha, perfil (nome, timezone, idioma), troca de senha, exportação JSON e exclusão de conta.
- **Grupos** de até 2 pessoas: criador vira admin, convite por token (256 bits, 7 dias, uso único, revogável), solicitação de entrada com aprovação/rejeição, remoção de membro pelo admin, saída/exclusão de grupo solo. Convidado deslogado é redirecionado ao login preservando `next` e volta ao convite.
- **Tarefas** semanais: dias da semana, recorrente (semanal) ou eventual (permanece concluída), responsável (eu/parceiro/ambos), pontuação `split` (divide igual) ou `completer` (tudo para quem conclui), dificuldade 6/10/20/40, acúmulo de pendências dentro da semana, conclusão transacional idempotente (`completions/{taskId}__{weekKey}__{day}`), CRUD com modal e tooltips acessíveis, offline (Firestore persistence + SW shell).
- **Ranking**: pontos do mês atual, líder/empate/você, histórico de meses fechados com vencedores e pontos congelados (`monthlyResults`), fechamento de mês único por `lastResetMonth`.
- **Domínio** (`packages/domain`, puro, sem React/Firebase): semana ISO e mês no timezone do grupo (`America/Sao_Paulo` etc.), visibilidade com acúmulo, scoring, vitória/empate. 13 testes.
- **i18n** `en` + `pt-BR` (app 224 chaves, landing 225), troca persistida, `<html lang>`, `pnpm i18n:check` falha em chave faltando/vazia/placeholder divergente; ESLint bloqueia texto literal em JSX.
- **Landing** Astro SSG: home, how-it-works, features, FAQ, plans, privacy, terms, guides (+2 guias), tudo em EN e PT-BR; sitemap, robots (crawlers de IA liberados), `llms.txt`, JSON-LD (Organization, WebSite, SoftwareApplication, HowTo, FAQPage), hreflang, OG image; renderiza sem JS.
- **Analytics** PostHog EU **opcional por env** (sem chave = no-op): consentimento persistido no app e na landing, eventos sem PII (`signup_completed`, `group_created`, `invite_created`, `member_joined`, `task_created`, `task_completed`, `leaderboard_viewed`, `pwa_installed`, …).
- **PWA**: manifest completo, SW em modo prompt (banner de atualização, `SKIP_WAITING` só sob ação), shell offline, ícones/maskable, `noindex` no app.
- **Segurança**: Firestore Security Rules testadas no emulator (27 testes) para `users`, `groups`, subcoleções, `invites`, `joinRequests`; CSP/HSTS/XCTO/Referrer-Policy/Permissions-Policy/X-Frame via `firebase.json`; App Check pronto por env (`VITE_RECAPTCHA_SITE_KEY`, sem enforcement ainda).
- **Acessibilidade**: axe E2E sem violações critical/serious nas telas principais, overflow zero em 320/375/768/1280, foco preso/restaurado em modal, alvos 44px, tokens AA.

## Stack

| Área | Escolha |
|---|---|
| Monorepo | pnpm workspaces (`apps/app`, `apps/landing`, `packages/domain`, `packages/i18n`, `tests/rules`) |
| App | Vite 8 + React 19 + TypeScript 6 strict + CSS Modules + tokens CSS + `vite-plugin-pwa` |
| Landing | Astro 7 SSG (zero JS por padrão) |
| Dados/Auth | Firebase Auth + Firestore (cliente direto + Security Rules); sem backend/Cloud Functions no MVP (Spark) |
| Estado | `onSnapshot` + contextos React (`AuthContext`, `GroupContext`); sem Redux/React Query |
| Testes | Vitest + Testing Library (unit/componente), `@firebase/rules-unit-testing` (regras), Playwright + axe (E2E) |
| Lint/format | ESLint flat + typescript-eslint; Prettier |

Decisões e alternativas rejeitadas: `PLAN.md` §1.

## Estrutura

```
apps/
  app/        PWA React (src/pages, components/ui, components/tasks, lib/{auth,groups,tasks,analytics,firebase,links}, styles)
  landing/    Astro SSG (src/pages, src/components, src/i18n, public/{analytics.js,llms...})
packages/
  domain/     Regras puras: week/month key por timezone, acúmulo, scoring, ranking, split
  i18n/       i18next + catálogos en/pt-BR + validador de paridade
tests/rules/  Testes das Firestore rules (emulator)
e2e/          Playwright: tasks, leaderboard, a11y/responsividade
scripts/      check-i18n, check-pwa, auth-smoke, group-smoke, prod-e2e-smoke, backup-firestore
docs/         RUNBOOK.md (deploy/rollback/backup/quotas), LAUNCH.md (checklist, limites, KPIs)
.omp/skills/  Skills locais do projeto (convenções, domínio, regras, tokens, i18n, SEO/LLM)
legacy/       App Expo antigo (pasta local gitignored; código no histórico do git)
PLAN.md       Plano mestre: arquitetura, modelo de dados, etapas 0–12, decisões e backlog
firebase.json / .firebaserc / firestore.rules / firestore.indexes.json
```

## Rodando localmente

Pré-requisitos: Node ≥ 22.12, pnpm 8.15.9 (`packageManager`), Java 21 (emulator), Firebase CLI.

```bash
pnpm install

# config local do app (não commitar)
cp apps/app/.env.example apps/app/.env
# preencher VITE_FIREBASE_* com a config do app web no Firebase Console (duotidy-997d4)

# emulador (recomendado para dev)
firebase emulators:start --only auth,firestore
# em apps/app/.env.local: VITE_USE_EMULATORS=true

pnpm dev:app       # http://localhost:5173
pnpm dev:landing   # http://localhost:4321 (EN) / /pt/
```

`VITE_USE_EMULATORS` só é lido com `DEV` do Vite (não vaza para build de produção). E-mails de verificação no emulador saem no log do console do emulator.

## Comandos

| Comando | O que faz |
|---|---|
| `pnpm lint` | ESLint (inclui regra anti-literal em JSX) |
| `pnpm typecheck` | `tsc --noEmit` + `astro check` |
| `pnpm test` | Vitest em todos pacotes (app, domain, i18n, landing) |
| `pnpm i18n:check` | Paridade `en`/`pt-BR` de app e landing |
| `pnpm build` | Build de produção app + landing |
| `pnpm rules:test` | Testes das Security Rules no emulator |
| `pnpm auth:smoke` / `pnpm group:smoke` | Smokes contra emulador |
| `pnpm pwa:check` | Manifest, SW prompt-mode e shell offline em Chromium |
| `pnpm e2e` | Playwright em emulator (tasks, leaderboard, a11y, 320–1280) |
| `script` smoke prod | ver abaixo |

Smoke de produção (EN e PT-BR completos, cria e apaga os dados de teste no fim):

```bash
firebase projects:list >/dev/null   # renova access_token da CLI (expira ~1h)
TOKEN=$(node -e "console.log(JSON.parse(require('fs').readFileSync(process.env.HOME+'/.config/configstore/firebase-tools.json','utf8')).tokens.access_token)")
FIREBASE_ADMIN_TOKEN="$TOKEN" node scripts/prod-e2e-smoke.mjs
```

CI (`.github/workflows/ci.yml`): lint, typecheck, test, i18n:check, build, rules:test, auth:smoke, group:smoke, pwa:check, e2e.

## Env

App (`apps/app/.env`, gitignored; shape em `.env.example`): `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, `VITE_APP_URL`, `VITE_SITE_URL`, `VITE_SUPPORT_URL`, `VITE_POSTHOG_KEY` (opcional), `VITE_POSTHOG_HOST`, `VITE_RECAPTCHA_SITE_KEY` (opcional/App Check).

Landing (`apps/landing/.env`): `PUBLIC_SITE_URL`, `PUBLIC_APP_URL`, `PUBLIC_SUPPORT_URL`, `PUBLIC_POSTHOG_KEY` (opcional), `PUBLIC_POSTHOG_HOST`.

Nada de domínio hardcoded: troca de `*.web.app` para domínio próprio é só env + `firebase deploy` (ver `PLAN.md` §6.1 e `docs/RUNBOOK.md`).

## Deploy

Sites Firebase Hosting (Spark, custo R$ 0): alvo `landing` → `duotidy-landing`, alvo `app` → `duotidy-app` (`.firebaserc`). Passo a passo, headers/CSP, rollback, backup (`scripts/backup-firestore.mjs`), quotas e ativação de domínio próprio estão em `docs/RUNBOOK.md`.

## Verificação de produção (última: 2026-12-22)

- Lighthouse mobile: landing EN e PT 100/100/100/100; app `/login` 93 perf / 100 a11y / 100 best-practices / SEO 63 (noindex intencional).
- Smoke de produção: fluxo completo EN e PT-BR verde, console sem erros.
- Sitemap (20 URLs) todas 200; JSON-LD e render sem JS conferidos.
- Projeto de produção limpo de dados de teste (0 contas, 0 users/groups/invites).

## O que falta / próximos passos

1. **Domínio próprio** (`duotidy.com`): comprar, configurar Hosting + Auth domains + envs + redirect 301 dos `*.web.app`; só então Search Console/Bing e envio do sitemap.
2. **App Check**: gerar site key reCAPTCHA v3 no console, setar `VITE_RECAPTCHA_SITE_KEY`, deploy, monitorar e aplicar enforcement em Firestore/Auth.
3. **Teste em dispositivo real**: instalar PWA e validar offline em iOS Safari e Android Chrome (só validado em Chromium headless).
4. **PostHog**: criar projeto EU, setar `VITE_POSTHOG_KEY`/`PUBLIC_POSTHOG_KEY`, deploy; opcionalmente conectar o MCP PostHog read-only (registrado em `PLAN.md` §9, não instalado).
5. **Commit/PR**: este branch contém o monorepo web; abrir PR na `main` e deixar CI rodar.
6. **Marca**: registro INPI/USPTO, handles, teste de lembrança com público (checklist `PLAN.md` §7).
7. **Backlog fora do MVP** (`PLAN.md` §7): push/lembretes 06:30 e 20:00 (precisa backend/VAPID), pagamento/assinatura (Stripe + Cloud Functions ou backend), limites freemium server-side, login social/2FA, Sentry, histórico além de meses fechados, app nativo.

Limites conhecidos e KPIs iniciais: `docs/LAUNCH.md`.

## Contexto para continuar de outra máquina

- Ler nesta ordem: `README.md` (este) → `PLAN.md` (decisões, modelo de dados, etapas, DoD) → `docs/RUNBOOK.md` → `docs/LAUNCH.md` → skills em `.omp/skills/duotidy-*`.
- **Segredos não estão no repo**: `apps/app/.env` (config Firebase + URLs) e login Firebase CLI (`firebase login`) precisam ser refeitos/configurados na máquina nova. `firebase use duotidy-997d4`.
- O emulador usa projeto `duotidy-997d4` (`.firebaserc`) e `tests/rules` limpa o Firestore do emulator entre arquivos.
- Não há backend: qualquer feature nova de dados precisa entrar em `firestore.rules` + teste em `tests/rules` (ver skill `duotidy-firebase-rules`).
- Toda string de UI/metadata vai para os catálogos `en` e `pt-BR`; `pnpm i18n:check` é gate (ver skill `duotidy-i18n-check`).
- `legacy/README.md` (local, gitignored) é o README do app Expo antigo, mantido só como referência histórica.

## Referências do projeto

- `PLAN.md` — plano mestre (arquitetura, modelo de dados, etapas 0–12, decisões, backlog).
- `docs/RUNBOOK.md` — deploy, rollback, backup, quotas, App Check, domínio próprio, incidentes.
- `docs/LAUNCH.md` — checklist de lançamento, verificação de produção, limites do MVP, canais e KPIs.
- `.omp/skills/duotidy-*` — convenções e regras locais para agentes/devs.
