# Lançamento — DuoTidy (MVP)

Checklist executável antes de divulgar. Comandos/URLs conferidos em 2026-12-22.

## 1. Checklist de lançamento

| Item | Status | Evidência / observação |
|---|---|---|
| Nome/marca | ok | `DuoTidy`; `duotidy.com` não comprado (validação de marca feita; registro posterior) |
| Domínio | provisório | Produção em `duotidy-landing.web.app` + `duotidy-app.web.app`; troca para domínio próprio é só config (`docs/RUNBOOK.md`) |
| Privacidade / Termos | ok | `/privacy/`, `/terms/` e `/pt/…`; links no app (`LegalLinks`) |
| Suporte | ok | `PUBLIC_SUPPORT_URL`/`VITE_SUPPORT_URL` → GitHub Issues do repo |
| Analytics | opcional por env | PostHog EU só com consentimento; sem chave = no-op |
| SEO | ok | 20 URLs do `sitemap.xml` em 200, `robots.txt`, `llms.txt`, JSON-LD (Organization/WebSite/SoftwareApplication/HowTo/FAQPage), hreflang en/pt-BR/x-default, render sem JS |
| PWA | ok | manifest + SW (modo prompt) + shell offline (`pnpm pwa:check`) |
| Custos | ok | Firebase Spark (sem cartão), Hosting Spark; único custo futuro = domínio |
| App Check | pendente | Código pronto por `VITE_RECAPTCHA_SITE_KEY`; falta gerar site key e aplicar enforcement |
| Search Console / Bing | pendente | Fazer só quando o domínio próprio estiver ativo (evita indexar `*.web.app` como canônico) |

## 2. Verificação de produção (repetir a cada release)

```bash
# QA 1 — checks locais
pnpm lint && pnpm typecheck && pnpm test && pnpm i18n:check && pnpm build && pnpm rules:test && pnpm e2e

# QA 2 — smoke E2E em produção EN + PT-BR com 2 contas reais (cria e limpa ao final)
firebase projects:list >/dev/null   # renova o access_token da CLI se expirado
TOKEN=$(node -e "console.log(JSON.parse(require('fs').readFileSync(process.env.HOME+'/.config/configstore/firebase-tools.json','utf8')).tokens.access_token)")
FIREBASE_ADMIN_TOKEN="$TOKEN" node scripts/prod-e2e-smoke.mjs

# QA 3 — Lighthouse mobile (landing EN/PT e login do app)
# metas: landing P/A/BP/SEO >= 95; app Perf >= 90, A >= 95, BP >= 90 (SEO do app é noindex por design)
```

Resultado de 2026-12-22:
- Landing EN e PT: Performance 100 · Acessibilidade 100 · Best Practices 100 · SEO 100 (LCP 0,8 s, CLS 0).
- App `/login`: Performance 93 · Acessibilidade 100 · Best Practices 100 · SEO 63 (esperado: `noindex`), console sem erros.
- Smoke de produção (fluxo completo nos dois idiomas, 2026-12-22): EN e PT-BR — login → grupo → tarefa → concluir → convite → pedido → aprovar → leaderboard → perfil, `errors: []` nos dois; landing EN/PT conferidas.
- Regras negam anônimo (403); headers CSP/HSTS/XCTO/Referrer/Permissions/X-Frame conferidos via `curl`.

Limpeza: o script de smoke agora apaga sozinho as contas `prod-*@example.com`, `users`, `groups` (e subcoleções) e `invites` dos grupos criados no `finally`. Em caso de falha no meio do fluxo, rodar a limpeza manualmente via REST admin (não há Cloud Function no Spark).

## 3. Limites conhecidos do MVP

- **Sem push/lembretes**: notificações 06:30/20:00 exigem Web Push + servidor (fora do MVP; iOS só com PWA instalado).
- **Sem pagamento**: só plano gratuito; campos `plan` existem no modelo, sem cobrança/limites server-side.
- **Sem backend próprio**: Auth + Firestore direto do cliente com Security Rules; nada de Cloud Functions (Spark).
- **Sem login social / 2FA / troca de e-mail**.
- **Sem App Check em enforcement** (tokens não obrigatórios ainda).
- **Sem monitoramento de erros de cliente** (Sentry não provisionado; usar console + reprodução local).
- **Backup manual**: export via `scripts/backup-firestore.mjs` (sem agendamento no Spark).
- **Cotas Spark**: 50k leituras/dia, 20k escritas/dia, 20k exclusões/dia, 1 GiB; Auth 50k MAU; Hosting 10 GB/mês. Sem alerta automático — conferir Usage no console.
- **Histórico**: apenas meses fechados (`monthlyResults`); sem exportação/importação no app (exclusão de conta remove tudo).
- **Dispositivo real**: PWA instalável e offline validados em Chromium headless; falta teste manual em iOS Safari e Android Chrome antes de divulgar.
- **Idiomas**: somente `en` e `pt-BR`.

## 4. Conteúdo, canais e KPIs iniciais

Objetivo dos primeiros 30 dias: validar ativação (dois membros no mesmo grupo usam o app), não volume.

| Canal | Ação inicial |
|---|---|
| Diretório/social de lançamento | Posts curtos em comunidades de organização doméstica / casais (EN e PT-BR), apontando para a landing |
| Conteúdo orgânico | 2 guias já publicados (`/guides/weekly-chore-schedule/`, `/guides/fair-division/`); publicar 1 guia/mês por dúvida real dos usuários |
| Backlinks | Pedir inclusão em listas de apps de rotina doméstica/casal; evitar diretórios pagos |
| LLM/IA | Manter `llms.txt`, FAQ e guias em HTML estático; não prometer citação em LLMs |

KPIs (PostHog, quando a chave estiver configurada; eventos já instrumentados):
- Funil: `signup_completed` → `group_created` → `invite_created` → `member_joined` → `task_created` → `task_completed`.
- Ativação: % de grupos com 2 membros e ≥ 1 tarefa concluída na primeira semana.
- Retenção: grupos ativos em D7/D30; `leaderboard_viewed` por grupo.
- Instalação: `pwa_installed` / `signup_completed`.
- Idioma: proporção `locale=pt-BR` vs `en` em `signup_completed`.

## 5. Rollback e contato

- Rollback: `docs/RUNBOOK.md` (Hosting → revert da release; regras → `firebase deploy --only firestore:rules` da versão anterior do git).
- Suporte: GitHub Issues do repo (`VITE_SUPPORT_URL`/`PUBLIC_SUPPORT_URL`).
- Incidente: `docs/RUNBOOK.md` § Incidente.
