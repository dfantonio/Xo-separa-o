# Runbook — DuoTidy (MVP)

Estado atual: Firebase Spark (`duotidy-997d4`), Firestore `southamerica-east1`.
Landing: https://duotidy-landing.web.app — App: https://duotidy-app.web.app.

## Deploy

Requer um login Firebase válido (`firebase projects:list` deve listar `duotidy-997d4`).

```bash
# 1. Build com URLs de produção (trocar quando houver domínio próprio)
PUBLIC_SITE_URL=https://duotidy-landing.web.app \
PUBLIC_APP_URL=https://duotidy-app.web.app \
  pnpm --filter @duotidy/landing build

VITE_SITE_URL=https://duotidy-landing.web.app \
VITE_APP_URL=https://duotidy-app.web.app \
VITE_SUPPORT_URL=https://github.com/dfantonio/Xo-separa-o/issues \
  pnpm --filter @duotidy/app build

# 2. Regras/índices e sites
firebase deploy --only firestore:rules,firestore:indexes
firebase deploy --only hosting
```

Targets configurados em `.firebaserc`: `landing` → `duotidy-landing`, `app` → `duotidy-app`.
Headers/CSP ficam em `firebase.json`; o build da landing usa `inlineStylesheets: 'never'` para a CSP `style-src 'self'`.

## Rollback

- **Hosting (landing/app)**: console Firebase → Hosting → site → Histórico de releases → **Revert**.
  CLI: `firebase hosting:rollback` (interativo) ou `firebase hosting:clone duotidy-app:live duotidy-app:live` a partir da versão anterior.
- **Código**: `git revert` do commit e rodar o Deploy acima.
- **Firestore rules**: guardar a cópia anterior de `firestore.rules` (git) e rodar `firebase deploy --only firestore:rules`.
  Os dados não são versionados; schemas não mudam entre releases (mutações são aditivas).

## Backup / restore (Spark, custo R$ 0)

O Spark não tem export agendado para Cloud Storage (exige Blaze). Procedimento manual antes de qualquer operação de risco:

```bash
node scripts/backup-firestore.mjs export backups/firestore-$(date +%Y%m%d).json
# restaurar (idempotente por ID de documento):
node scripts/backup-firestore.mjs import backups/firestore-YYYYMMDD.json
```

O script usa o token da CLI Firebase; `backups/` é gitignored. Rodar semanalmente durante early access ou antes de deploys de regras.

## Quotas e custo (Spark)

- Firestore Spark: 50k leituras/dia, 20k escritas/dia, 20k exclusões/dia, 1 GiB armazenado. Ao atingir a cota o serviço recusa escritas (não cobra).
- Firebase Auth Spark: 50k MAUs.
- Hosting: 10 GB/mês (os sites usam < 2 MB).
- Alertas: Firebase Console → Usage and billing mostra o consumo; não há faturamento configurado.
  Não ativar Blaze sem: budget cap no Google Cloud, App Check e alerta de orçamento.
- Verificação rápida: `firebase firestore:databases:list` e console → Firestore → Usage.

## App Check (pendente de chave reCAPTCHA)

Código pronto em `apps/app/src/lib/firebase.ts`: com `VITE_RECAPTCHA_SITE_KEY` definido no build, inicializa App Check v3 (fora do emulator). Para ativar:
1. Console Firebase → App Check → registrar app web com reCAPTCHA v3 (gerar site key).
2. Build com `VITE_RECAPTCHA_SITE_KEY=<key>` e deploy.
3. Monitorar tokens válidos por alguns dias antes de aplicar enforcement em Firestore e Auth.

## Smoke de produção

Com `firebase login` ativo, gerar um token da CLI e rodar o fluxo de duas contas:

```bash
FIREBASE_ADMIN_TOKEN=<access_token da CLI> node scripts/prod-e2e-smoke.mjs
```

Cobre: login, onboarding/grupo, tarefa/criação/conclusão, convite, login do segundo usuário via link, aprovação, leaderboard, perfil, pt-BR e CTA da landing. Contas de teste são criadas com timestamp (limpar no console Auth/Firestore quando necessário).

## Domínio próprio (quando comprar)

1. Compra `duotidy.com`; Cloudflare DNS → Firebase Hosting domínios customizados `duotidy.com`/`www.` no site landing e `app.duotidy.com` no site app.
2. Adicionar domínios em Auth → Settings → Authorized domains.
3. Rebuild com `PUBLIC_SITE_URL`/`PUBLIC_APP_URL`/`VITE_*` novos + `firebase deploy --only hosting`.
4. Redirect 301 do `*.web.app` antigo se necessário (Hosting redirects em `firebase.json`).
5. Search Console + Bing: enviar `sitemap.xml` só depois do domínio próprio.

## Incidente

- **Site fora**: verificar status do Firebase (`status.firebase.google.com`); rollback da release no console Hosting.
- **Erro de regra (403 inesperado)**: conferir console do browser (Firestore devolve `PERMISSION_DENIED`), comparar `firestore.rules` com o último deploy, rodar `pnpm rules:test` localmente e reverter se preciso.
- **Cota estourada**: o Firestore recusa escritas; aguardar reset diário (meia-noite UTC? verificar console) ou reduzir uso; documentar o pico.
- **Conta comprometida**: reset de senha pelo Auth, remover membro do grupo via admin; exclusão de conta via Perfil (remove dados).
- **Erros de cliente**: não há Sentry no MVP (free tier não provisionado); usar console do browser + reprodução local com emulador.
