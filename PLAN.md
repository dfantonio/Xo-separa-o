# Plano — DuoTidy / Web PWA (MVP freemium)

Status: MVP lançável — Etapas 0–12 concluídas (pendências de dispositivo real e domínio próprio registradas em `docs/LAUNCH.md`)
Progresso:
- [x] Etapa 12 — launch readiness: `docs/LAUNCH.md` (checklist de lançamento, limites conhecidos, canais/KPIs, rollback/suporte, QA de produção); Lighthouse mobile de produção 100/100/100/100 na landing EN e PT e app `/login` 93/100/100/bp 100 (`seo 63` esperado por `noindex`); 20 URLs do sitemap em 200; render sem JS e JSON-LD conferidos; smoke E2E de produção com 2 contas verde (`errors: []`); regras negam anônimo (403); CSP do app ganhou `https://apis.google.com` (Firebase Auth carregava `gapi` e gerava erro de console no Lighthouse); contas/docs de smoke limpos do projeto; pendências: App Check sem site key, Search Console/Bing após domínio próprio, teste manual em iOS Safari/Android Chrome.
- [x] Etapa 11 — Firebase Hosting em produção (`duotidy-landing.web.app` + `duotidy-app.web.app`), Firestore rules/indexes deployados, CSP/HSTS/XCTO/Referrer-Policy/Permissions-Policy + cache em `firebase.json`, Auth domains adicionados, links de ação de e-mail direcionados ao app (`actionCodeSettings`), App Check pronto por env (pendente de site key reCAPTCHA), backup Spark sem custo (`scripts/backup-firestore.mjs`), runbook (`docs/RUNBOOK.md`), smoke E2E de produção com 2 contas (`scripts/prod-e2e-smoke.mjs`) verde e console limpo; 3 bugs de produção corrigidos no caminho: emulator vazando no build de prod, redirect de convite perdendo `next`, e `closeMonthIfNeeded` competindo com o primeiro toggle (agora `lastResetMonth` nasce na criação do grupo).
- [x] Etapa 0 — decisões registradas neste plano e em `.omp/skills/`; pendente rascunho de privacidade/termos (Etapa 9) e lista de limites free.
- [x] Etapa 1 — scaffold monorepo, checks e build verificados localmente; CI criado (`.github/workflows/ci.yml`), PR ainda não aberto.
- [x] Etapa 2 — tokens AA, primitivos, shell responsivo, ícones/logo provisórios e testes de contraste/UI.
- [x] Etapa 3 — Auth Firebase (cadastro, login, reset, verificação, perfil, troca de senha, exclusão, logout), rotas protegidas, `users/{uid}`, i18n, regras testadas no emulator.
- [x] Etapa 4 — grupos, convites por token (expiração 7 dias, uso único), solicitação/aprovação/rejeição, remoção/saída, regras de 2 membros/admin imutável, `joinRequests`, testes de regras (16) e smoke ponta a ponta no emulator.
- [x] Etapa 5 — domínio de tarefas em `packages/domain` (week/day keys por timezone, acúmulo legado, scoring 6/10/20/40 split exato/completer, ranking, snapshot mensal), persistência `tasks.ts` (CRUD/archive/toggle transacional, `completions` separada, fechamento de mês único via `lastResetMonth`), regras Firestore e testes (13 unitários + 5 transacionais + 9 de regras).
- [x] Etapa 6 — UI de tarefas (`TasksScreen`, `TaskForm`, `TaskItem`), abas/pickers de dias, recorrência, responsável, pontuação, dificuldade, tooltips acessíveis, estados vazio/carregando/erro/offline, Firestore offline persistence, i18n 180 chaves + lint anti-literal, E2E Playwright (cadastro→verificação→grupo→tarefa→idioma).
- [x] Etapa 7 — tela de ranking (`LeaderboardScreen`) com placar do mês atual, líder/empate/"você", histórico de meses anteriores com pontos congelados, estados vazio/erro, fechamento mensal via `closeMonthIfNeeded`, i18n 195 chaves, testes de componente (5) e E2E mobile 320px + idioma.
- [x] Etapa 8 — landing Astro SSG (EN na raiz, PT em `/pt/`), 10 páginas × 2 idiomas (home, como funciona, recursos, FAQ, planos, privacidade, termos, guias e 2 guias), catálogos próprios validados no `i18n:check`, SEO técnico (title/description/canonical/hreflang/OG), sitemap.xml, robots.txt com crawlers de IA, `llms.txt`, JSON-LD (Organization, WebSite, SoftwareApplication, HowTo, FAQPage, Article), OG image, Lighthouse mobile 100/100/100/100, app `noindex` + robots Disallow.
- [x] Etapa 10 — PWA: manifest completo (`id`, `lang`, `categories`, maskable), metas Apple/mobile, SW em modo prompt com banner de atualização (`SKIP_WAITING` sob demanda, sem `skipWaiting` automático), prompt de instalação (`beforeinstallprompt`, dispensa persistente), shell offline via precache + navegação fallback, Firestore persistence; acessibilidade: skip link, `main id="main"`, headings, foco preso/restaurado no Modal, alvos de toque 44px, `overflow-x: clip`, tokens `brand-soft`/`partner-soft`; `@axe-core/playwright` E2E em login/signup/verify/onboarding/tasks/modal/leaderboard/group/profile (0 críticas/sérias) e overflow zero em 320/375/768/1280; `pnpm pwa:check` valida manifest, SW prompt e shell offline com Chromium offline; `pnpm i18n:check` 224 chaves app.
- [x] Etapa 9 — analytics com PostHog EU opcional por env (capture v1, eventos anônimos sem PII e propriedades allowlisted), consentimento persistente no app e na landing (`banner` SSG + `analytics.js` sem bloquear renderização/indexação), opt-out e troca no Perfil, `pwa_installed`, eventos do funil/produto, políticas de privacidade/termos revisadas EN/PT (retenção, exclusão, exportação JSON), contato via suporte público, links legais no app/landing, exportação e exclusão de conta segura (solo admin/parceiro/pendências).
Data: 2026-12-21
Objetivo: levar o app de organização de tarefas domésticas para a web como PWA mobile-first, público, multi-idioma, com conta de usuário, landing page indexável e custo zero de infraestrutura até existir faturamento.

---

## 1. Decisões de arquitetura (resumo)

| Área | Decisão | Runner-up rejeitado |
| --- | --- | --- |
| App | Vite + React + TypeScript, SPA/PWA, CSS tokens + CSS Modules | Next.js fullstack (mais peso, SSR desnecessário para app autenticado, Vercel Hobby não é comercial) |
| Landing | Astro estático, SSG, zero JS por padrão | Mesmo SPA do app (SEO fraco, crawlers/LLMs não executam JS) |
| Domínio | Landing na raiz `www.duotidy.com`; app em `app.duotidy.com` (domínio próprio pode ser adicionado depois; dev começa em subdomínio grátis `*.pages.dev`/`*.web.app`) | Landing em `/` e app em `/app` (mistura indexação, cookies e cache PWA) |
| Auth | Firebase Auth e-mail/senha (cadastro, login, reset, verificação) | Auth própria em backend (custo e superfície de ataque sem ganho no MVP) |
| Dados | Firestore com regras por membro do grupo e transações | Postgres/Supabase (pausa projeto grátis após 7 dias sem atividade) |
| Backend | Nenhum no MVP; Cloud Functions só quando houver push/cron/pagamento | API própria agora (infra e manutenção sem receita) |
| Hosting | Cloudflare Pages (grátis, permite uso comercial) ou Firebase Hosting Spark | Vercel Hobby (restrição não-comercial) |
| Analytics | Abstração própria; PostHog/Umami/GA4 conforme consentimento; Cloudflare Web Analytics na landing | Analytics acoplado direto no código |
| i18n | `i18next` + `react-i18next`, catálogos `en` e `pt-BR`, validação em CI | Textos hardcoded com tradução manual |
| Estado | Firestore `onSnapshot` + contextos React; sem Redux/React Query no MVP | Estado global complexo (YAGNI) |
| PWA | `vite-plugin-pwa` (Workbox), offline shell, Firestore offline persistence | App nativo/Expo (segunda plataforma antes de validar) |
| Moeda/plano | Somente gratuito agora; campos `plan`/entitlements preparados | Pagamento/Stripe antes de validar |

### Custos iniciais

- Firebase Spark: sem cartão; Auth e Firestore dentro das cotas grátis. Ao estourar cota, o serviço para — não cobra.
- Cloudflare Pages / Firebase Hosting: R$ 0.
- Domínio: único custo real (~R$ 40–60/ano); **opcional no início** — começar com subdomínio grátis (`*.pages.dev` / `*.web.app`) e adicionar `duotidy.com` depois sem refazer nada (ver §6.1).
- Não ativar Blaze sem budget cap, App Check e alertas de custo.

### Regiões e timezone

- Firestore: escolher região na criação (não muda depois). Para público inicial Brasil: `southamerica-east1`; confirmar disponibilidade e impacto LGPD antes de criar o projeto.
- Grupo armazena `timezone` IANA (ex.: `America/Sao_Paulo`); semana e mês são calculados no timezone do grupo, não no timezone do dispositivo.
- Semana ISO (segunda a domingo), mantendo a lógica atual de `weekKey` e acúmulo de tarefas.

---

## 2. Modelo de dados proposto

### `users/{uid}`

- `displayName`, `email`, `locale` (`en` | `pt-BR`), `timezone`, `groupId: string | null`, `createdAt`, `updatedAt`.

### `groups/{groupId}`

- `adminUid`, `memberUids: string[]` (máximo 2), `members: { [uid]: { name, joinedAt, score } }`, `timezone`, `plan: 'free'`, `lastResetMonth`, `createdAt`, `updatedAt`.
- Regra: `adminUid` é imutável; máximo 2 membros; somente admin remove o outro membro.
- Admin não pode sair sozinho do grupo: deve remover o outro membro ou excluir o grupo (decisão de produto registrada abaixo).

### `groups/{groupId}/tasks/{taskId}`

- `name`, `days: DayOfWeek[]`, `recurring`, `assignedTo: uid | 'both'`, `scoringMode: 'split' | 'completer'`, `difficulty`, `points`, `completedBy`, `completedAt`, `createdAt`, `updatedAt`.
- Tarefas não recorrentes mantêm `completedBy`/`completedAt`.
- Tarefas recorrentes: **não** guardar mapa infinito `completions` no documento da tarefa. Usar coleção separada:

### `groups/{groupId}/completions/{taskId__weekKey__day}`

- `taskId`, `weekKey`, `scheduledDay`, `by`, `at`.
- ID determinístico para permitir toggle idempotente em transação.
- Consulta da semana atual com filtro por `weekKey`; índice composto `(weekKey, taskId)` se necessário.
- Retenção/arquivamento: manter apenas semanas necessárias à UI; histórico mensal fica em `monthlyResults`.

> Motivo: o modelo atual `completions: Record<string, ...>` cresce para sempre e pode estourar o limite de 1 MiB por documento do Firestore. A semântica visível continua igual.

### `groups/{groupId}/monthlyResults/{YYYY-MM}`

- `month`, `members: { [uid]: { name, score } }`, `winnerUids: string[]`, `tie: boolean`, `closedAt`.
- Fechado por transação no primeiro acesso de um novo mês (quem abrir primeiro fecha o mês anterior com os scores atuais e zera os scores do mês corrente).
- Resultado imutável após fechamento; serve ao leaderboard histórico.
- Limitação conhecida: sem Cloud Function agendada, o fechamento acontece quando alguém abre o app. Aceitável no MVP; migrar para Function depois.
- Timezone e virada de mês usam `group.timezone`.

### Convite e entrada no grupo

Fluxo escolhido no MVP (seguro com Spark, sem backend):

1. Admin gera link `/join?token=<token aleatório 128+ bits>`; token fica em `invites/{token}` com `groupId`, `createdBy`, `expiresAt`, `used` (ou `usedBy`).
2. Convidado autenticado abre link, informa nome; grava `groups/{groupId}/joinRequests/{uid}` com `uid`, `name`, `token`, `status: 'pending'`.
3. Regra Firestore valida que o token existe, não expirou, não foi usado e aponta para o grupo; `uid` deve ser o usuário autenticado.
4. Admin vê solicitações pendentes e aprova/recusa. Aprovação é transação: adiciona uid a `memberUids`/`members` (se ainda houver vaga), marca request como `approved` e invalida o token.
5. Convidado acompanha o próprio request por `onSnapshot`; quando `approved`, entra no grupo.

Decisão alternativa: join automático sem aprovação. Rejeitado no MVP porque exige escrita cross-user validada em backend; pode virar Cloud Function depois. Validação de regras com emulator é obrigatória neste fluxo.

### Remoção de membro / saída

- Admin remove o outro membro: atualiza `memberUids`/`members`; solicitações pendentes do removido são apagadas; slot fica livre para novo convite.
- Removido perde acesso por regras; ao abrir o app, não consegue ler o grupo e volta ao estado "sem grupo". Seu documento `users/{uid}.groupId` é limpo pelo próprio cliente no próximo acesso.
- Histórico mensal já fechado é preservado. Scores do mês corrente do removido: definir na fase de produto — proposta: não apagar histórico fechado e exibir somente membros ativos no ranking corrente.
- Membro comum pode sair? Decisão proposta: sim, via "sair do grupo", sem apagar histórico; admin não sai sozinho.

---

## 3. Requisitos funcionais

### 3.1 Autenticação

- Cadastro com nome, e-mail, senha; login; logout; recuperação de senha por e-mail; verificação de e-mail; troca de senha; exclusão de conta.
- Mensagens de erro traduzidas em `en` e `pt-BR`; sem enumeração de e-mails; limite de tentativas/App Check.
- Sessão persistente; rotas protegidas; redirecionamento de retorno após login.
- Emails do Firebase Auth: aceitáveis no MVP; remetente/domínio próprio (SMTP/Function) fica para fase posterior.

### 3.2 Grupo e admin

- Usuário cria grupo e se torna admin.
- Admin convida parceiro por link/token com expiração e uso único.
- Admin aprova entrada, remove o outro usuário, regenera/revoga convite e exclui o grupo.
- Grupo tem no máximo 2 membros ativos.
- Usuário sem grupo vê onboarding para criar ou entrar em grupo.

### 3.3 Tarefas (manter comportamento atual)

- Tarefas recorrentes e não recorrentes.
- Múltiplos dias da semana por tarefa.
- Acúmulo de tarefa não concluída para o dia seguinte dentro da mesma semana; segunda não olha para trás; não acumula para o futuro.
- Dificuldades e pontos: fácil 6, médio 10, difícil 20, heroico 40 (todos múltiplos de 2 para divisão exata no modo "Ambos / dividir").
- Atribuição: eu, parceiro, ambos.
- "Ambos": divisão igualitária ou pontos para quem completar.
- Concluir/desconcluir em transação, incrementando/decrementando score do(s) membro(s).
- Swipe no mobile substituído por ações explícitas responsivas (editar/excluir) ou swipe acessível com botões equivalentes.
- Tooltips/ajuda contextual explicando: dificuldade e pontos, recorrência, múltiplos dias, acúmulo, responsável, modo de pontuação. Tooltip acessível por toque e teclado; texto i18n.

### 3.4 Leaderboard histórico

- Ranking do mês atual com placar e indicador de líder/empate.
- Seção "meses anteriores" com vencedor(es), empate e pontos de cada membro.
- Ordem: mês atual primeiro, depois meses mais recentes.
- Empty state quando ainda não existe histórico.
- Snapshot mensal sobrevive à remoção de membros e ao reset de scores.

### 3.5 Landing page, SEO, tráfego orgânico e LLMs

- Landing estática em Astro, na raiz do domínio; app PWA em subdomínio `app.`.
- Idiomas: `en` (padrão na raiz) e `pt-BR` em `/pt/`; `hreflang`, canonical, URLs estáveis.
- Páginas: home, como funciona, funcionalidades, FAQ, gratuito/planos futuros, privacidade, termos, guias/conteúdo orgânico.
- SEO técnico: title/description únicos, Open Graph/Twitter cards, imagens OG, sitemap, robots, JSON-LD (`SoftwareApplication`, `FAQPage`, `Organization`), HTML semântico, conteúdo legível sem JS.
- LLM-friendly: `llms.txt` (e `llms-full.txt` se útil) com fatos do produto, URLs, funcionalidades e planos; HTML limpo; conteúdo em Q&A; decidir explicitamente quais crawlers de IA são permitidos no `robots.txt`; não bloquear conteúdo em consent banner.
- Performance: LCP < 2,5 s, CLS < 0,1, INP < 200 ms em mobile; imagens otimizadas; JavaScript mínimo.
- App em subdomínio com `noindex` para não competir com landing; links de convite também `noindex`.
- Search Console/Bing configurados; sitemap enviado; monitoramento de indexação.

### 3.6 Multi-idioma (en + pt-BR)

- Todos os textos de UI, metadata, landing, erros, tooltips, aria-labels, placeholders, emails/telas de auth cobertos.
- Detecção inicial pelo navegador; preferência persistida; seletor de idioma; `lang` atualizado no `<html>`.
- Datas/números via `Intl`; semana/mês no timezone do grupo; plurais via i18next.
- Validação obrigatória em CI:
  - Script `i18n:check`: conjuntos de chaves idênticos entre `en` e `pt-BR`, sem valores vazios, sem `TODO`, mesmos placeholders/variáveis em cada chave.
  - Recursos tipados no TypeScript para chaves estáticas; chave inexistente quebra typecheck.
  - Lint `i18next/no-literal-string` (ou regra equivalente) para pegar texto visível esquecido em JSX/atributos; exceções explícitas apenas para marca, números e conteúdo dinâmico.
  - Teste unitário de paridade de traduções e pluralização.
  - Landing: validação das páginas geradas em ambos os idiomas e de metadados/hreflang.
- Nomes de tarefas e nomes de usuários são conteúdo do usuário, não traduzidos.

### 3.7 Analytics

- Camada `analytics.ts` com interface; provedor plugável; no-op quando sem consentimento ou bloqueado.
- Proposta: PostHog (região EU) para produto + Cloudflare Web Analytics (cookieless) na landing; validar custo/consentimento antes de escolher. GA4 é alternativa, porém exige consentimento e pesa mais.
- Consentimento explícito para analytics com cookies/identificadores; cookies essenciais de auth não dependem de banner.
- Eventos sem PII e sem conteúdo de tarefas:
  - `signup_started`, `signup_completed`, `login_completed`, `password_reset_requested`
  - `group_created`, `invite_created`, `join_request_sent`, `member_joined`, `member_removed`
  - `task_created`, `task_completed`, `task_uncompleted`, `task_deleted`
  - `leaderboard_viewed`, `locale_changed`, `pwa_installed`
  - Landing: `landing_view`, `cta_clicked`, `pricing_viewed`, `faq_opened`
- Propriedades permitidas: `locale`, `platform`, `isPWA`, plano, IDs pseudonimizados; nunca nome/e-mail/tarefa.
- Métricas de funil: visita landing → cadastro → grupo criado → parceiro entrou → primeira tarefa → primeira conclusão; retenção D1/D7.
- Sem session replay no MVP.

### 3.8 PWA e acessibilidade

- Manifest, ícones 192/512/maskable, `apple-touch-icon`, theme color, splash/ícone.
- Service worker: shell offline, update controlado, sem cache de dados sensíveis fora do Firestore offline.
- Firestore offline persistence; indicador de offline; fila de escrita do SDK; tratar erros de permissão/conflito.
- Responsivo mobile-first: 320, 375, 768, 1280 px; sem overflow horizontal; alvos de toque ≥ 44 px.
- WCAG 2.2 AA: contraste, foco visível, navegação por teclado, labels, erros associados, tooltips acessíveis por toque/teclado, `prefers-reduced-motion`.
- Push/notificações agendadas: **fora do MVP** (Web Push exige servidor/VAPID e iOS só suporta com PWA instalado). Não prometer 06:30/20:00 no MVP.

### 3.9 Freemium (preparação, sem cobrança agora)

- `groups.plan = 'free'`; ponto central de entitlements no código; limites de plano não implementados como paywall nesta fase.
- Não implementar Stripe/pagamento agora.
- Quando houver faturamento: Cloud Functions (Blaze com budget cap) ou backend próprio para webhook, claims e limites server-side.
- Futuro: limites de tarefas/histórico/grupos, exportação, push, plano pago.

---

## 4. Landing, marca e identidade visual

### 4.1 Pesquisa de mercado e nome comercial

#### Mercado observado (pesquisa web, 2026-12)

| Concorrente | Foco | Modelo observado |
| --- | --- | --- |
| DuoLar (BR) | tarefas, compras e manutenção para casais | grátis em PT-BR, posicionamento local |
| Kazu (BR) | casais e dividir casa | landing em PT-BR, planos |
| Roxily | casais, tarefas/rotinas, lembretes | app, grátis + IAP |
| FairChore | pontos/“dívida” de esforço, casais/famílias | multicanal, PT-BR |
| Sweepy | limpeza por cômodo + leaderboard | app store, forte marca visual |
| Tody | limpeza por cômodo | app consolidado |
| Nipto | gamificação de tarefas (ovos) | app |
| OurHome | tarefas, recompensas, famílias | app |
| ChoreSplit / Choresly / DuoDo | gestão de tarefas, casais/famílias | SaaS/app |
| Casa Justa / Parentalidade Positiva (BR) | carga mental e divisão justa | landing PT-BR |

Leitura: o nicho é concorrido em “lista de tarefas para casais”, mas menos explorado em **ranking mensal/competição leve + histórico de vencedores + PWA sem instalação**. Nome/canal em PT-BR tem vários clones diretos (“Casa Justa”, “DuoLar”, “Kazu”, “FairChore”), então a marca não pode ser genérica.

#### Nomes descartados / conflitos encontrados

- `DuoDo`: conflito direto — `getduodo.com` (“AI-Powered Shared Task & Calendar App for Couples and Family”), app na App Store (`id6738073645`), app no Google Play (“DuoDo - Todo con amigos”) e `duodo.com` registrado desde 2014. Não usar como marca global.
- `Pairly`: já usado por apps de casal/care.
- `Choresly`: app/domínio ativo.
- `TidyLoop`: app e `.io` ativos.
- `TidyPair`: app na App Store.
- `DuoNest`: marca/startup e produto usados.
- `DuoTask`: apps ativos na App Store, `duotask.app`, `duotask.net`.
- `DuoPact`: app de casal ativo (Product Hunt/App Store); domínio registrado.
- `PairDo` / `Pairdo`: app de casal ativo; `pairdo.app`.
- `Tidoo`: apps ativos; domínio registrado.
- `HomeDuo`, `DuoHome`, `PairHouse`, `CasaDois`, `Casapar`, `DuoLar`, `Casa Justa`, `TidyDuo`: domínio ou uso ativo; alguns com marca/empresa existente.

#### Shortlist recomendada (checagem inicial 2026-12-21)

| Nome | Racional | Domínios | Riscos / observação |
| --- | --- | --- | --- |
| **DuoTidy** (decidido) | EN neutro, “dois + organizar”, fácil de pronunciar e lembrar; funciona em PT-BR e EN | `duotidy.com` livre no whois (2026-12-21); `.com.br` conferir no registrar | “duo” é clichê no nicho; buscar formal INPI 9/42, USPTO/EUIPO, lojas e handles antes de investir em marca |
| **DuoChore** | EN, descritivo, internacional; bom para SEO de categoria | `duochore.com` livre; `duochore.com.br` livre; `.app` checar | descritivo/genérico; marca mais fraca, maior risco de concorrente |
| **LarJunto** | PT-BR natural (“lar” + “junto”); marca mais forte em PT | `larjunto.com` livre; `larjunto.com.br` livre; `.app/.io` checar | não é internacional-first; usar só se foco for Brasil |
| **DividLar** | PT-BR, ação clara, memorável | `dividlar.com` livre; `dividlar.com.br` livre; `.app/.io` checar | não é internacional-first; checar INPI/handles |
| **DoisLar** | PT-BR curto, “dois” + “lar” | domínios checar; buscar conflitos | não é internacional-first; pode soar literal |

**Decisão: DuoTidy** como marca global (internacional-first, funciona em EN/PT). Runner-ups: DuoChore (SEO/categoria), LarJunto e DividLar (somente PT-BR). Evitar `DuoDo` por conflito direto. Antes de comprar/registrar: busca formal INPI (classes 9 e 42), USPTO/EUIPO se houver plano internacional, handles sociais, App Store/Google Play e busca exata do nome; registrar domínio `.com` e `.com.br`; juridicamente, busca inicial não substitui clearance profissional.

Tagline provisória:
- PT-BR: “A casa em dia, a dois.” / “Dividam o lar, não o cansaço.”
- EN: “Home, together.” / “Share the home, not the mental load.”

“Xô Separação” pode permanecer como nome de campanha/tagline PT-BR, não como marca principal. Marca principal: **DuoTidy**.

#### Validação de marca (checklist)

- [x] Nome final aprovado contra critérios: pronúncia EN/PT, sem acento, domínio `.com`, sem conflito de marca, sem significado negativo (`DuoTidy`, checagem inicial 2026-12-21).
- [ ] Busca INPI (9/42), USPTO/EUIPO (se aplicável), domínios, lojas, sociais e web registradas com data/resultado.
- [ ] Registro de domínio(s) e handles principais (`duotidy.com`/`.com.br` podem ser comprados depois; ver §6.1).
- [ ] Tagline EN/PT e tom de voz aprovados.
- [ ] Teste rápido com 5–10 pessoas do público (lembrança e entendimento do name).

### 4.2 Identidade visual e validação

Estado atual (`BRAND_LOGO.md`): rosa `#E94560`, azul `#3A86FF`, roxo `#8338EC`, fundo branco/cinza. Contraste medido (WCAG):

| Cor atual | Sobre branco | Texto branco sobre ela | Veredito |
| --- | --- | --- | --- |
| `#E94560` rosa | 3,83:1 | 3,83:1 | falha AA texto normal (mín. 4,5:1) |
| `#3A86FF` azul | 3,48:1 | 3,48:1 | falha AA texto normal |
| `#8338EC` roxo | 5,61:1 | 5,61:1 | passa AA |
| `#888888` texto claro | 3,54:1 | — | falha AA; usar `#6B7280` (4,83:1) |
| `#27AE60` sucesso | 2,87:1 | — | falha AA; usar `#15803D` (5,02:1) |

Paleta acessível recomendada (mantendo a leitura de marca “eu = rosa, parceiro = azul, nós = roxo”):

| Token | Hex | Contraste sobre branco | Uso |
| --- | --- | --- | --- |
| `--brand` | `#BE123C` | 6,29:1 | ações primárias, texto/botão com branco |
| `--brand-strong` | `#9F1239` | 8,02:1 | hover/foco, texto de destaque |
| `--partner` | `#1D4ED8` | 6,70:1 | membro B, links |
| `--partner-strong` | `#1E3A8A` | 10,36:1 | hover/foco |
| `--shared` | `#6D28D9` | 7,10:1 | tarefas “Ambos” |
| `--shared-strong` | `#5B21B6` | 8,98:1 | hover/foco |
| `--success` | `#15803D` | 5,02:1 | sucesso |
| `--danger` | `#B91C1C` | 6,47:1 | erro/excluir |
| `--warning` | `#B45309` | 5,02:1 | aviso |
| `--text` | `#222222` | 15,91:1 | texto principal |
| `--muted` | `#4B5563` | 7,56:1 | labels/secundário |
| `--subtle` | `#6B7280` | 4,83:1 | dica/placeholder (mínimo AA) |

- Rosa/azul originais podem sobreviver como cores decorativas/ícone grandes (não texto pequeno), desde que não carreguem informação sozinhos.
- Não usar cor como único indicador de status; usar ícone/texto (daltonismo).
- Logo provisório deve funcionar em 48×48, favicon, maskable icon, header da landing e fundo claro/escuro.
- Definir tipografia, escala, espaçamento, raios, sombras, estados, foco visível; dark mode opcional (fora do MVP).
- Criar kit: logo SVG, ícones PWA, favicon, OG image, tokens CSS, guia curto de tom de voz.
- Validar com axe/Lighthouse e checagem de contraste em CI.

---

## 5. Revisão crítica: o que falta no escopo original

Itens que precisam ser decididos/documentados antes ou durante a implementação:

1. **Pontuação "Ambos / dividir" (resolvido)**: pontos passam a ser múltiplos de 2 — fácil 6, médio 10, difícil 20, heroico 40. `Math.round(points/2)` fica exato; ambos recebem metade sem criar pontos. Teste fixa 6→3+3, 10→5+5, 20→10+10, 40→20+20.
2. **Crescimento de `completions` (resolvido)**: coleção separada `groups/{groupId}/completions/{taskId}__{weekKey}__{scheduledDay}`, escrita em transação e leitura apenas das semanas relevantes; limpeza/arquivamento de semanas antigas após N meses (histórico fica em `monthlyResults`). Documento da tarefa não cresce.
3. **Limite de grupo (resolvido)**: regras Firestore exigem `memberUids.size() <= 2`, `adminUid` imutável e aprovação de convite checa vaga em transação. UI não é fonte de verdade.
4. **Ciclo de vida da conta (resolvido)**: excluir conta remove `users/{uid}`, sai do grupo ou exclui grupo se for admin sozinho, apaga `joinRequests` do uid; membro removido/sai tem `memberUids`/`members` atualizados e `users/{uid}.groupId = null`, acesso negado por regra, histórico fechado preservado.
5. **Admin não pode ficar preso (resolvido)**: admin só sai removendo o outro membro (grupo fica só com admin) ou excluindo o grupo; UI explica e bloqueia "sair" enquanto houver parceiro; grupo só com admin tem "excluir grupo".
6. **Convite (resolvido)**: token aleatório ≥128 bits, expiração 7 dias, uso único, revogável pelo admin, aprovação obrigatória, limite de 5 convites ativos, App Check/rate limit; erros genéricos para token inválido/expirado/usado; testes de regras cobrem todos os casos.
7. **Timezone e virada de semana/mês**: casal em fusos diferentes; definir timezone do grupo e comportamento de acúmulo na virada.
8. **Segurança Firestore**: regras para grupo, tarefas, completions, monthlyResults, invites, joinRequests, users; testes com Firebase Emulator; App Check; proteção contra leitura de grupo por não-membro; nunca confiar em `memberId`/`adminUid` do cliente.
9. **LGPD/privacidade**: política de privacidade, termos, base legal, consentimento de analytics, retenção, exclusão/exportação de dados, transferência internacional (Google/Firebase), dados de menores, contato de suporte.
10. **Emails transacionais**: reset/verificação em dois idiomas; templates padrão do Firebase são limitados; definir se basta no MVP ou se precisa SMTP/Function com domínio próprio e SPF/DKIM.
11. **Push/notificações**: não é viável com Firebase Spark + PWA sem servidor; decisão explícita de remover do MVP ou substituir por lembretes por e-mail (também exige backend/cron).
12. **SEO de landing**: precisa ser SSG/estática; SPA não é indexável de forma confiável por crawlers e LLMs; definir idioma raiz, URLs, hreflang, sitemap, conteúdo orgânico e estratégia de backlinks.
13. **LLM discovery**: `llms.txt` não é garantia de citação; precisa de conteúdo factual, URLs estáveis, dados estruturados e monitoramento; decidir política de crawlers de IA.
14. **Analytics e privacidade**: consentimento, bloqueadores, eventos sem PII, escolha de provedor, custo e retenção; evitar duplicidade entre landing e app.
15. **Identidade visual**: contraste da paleta atual falha AA em texto normal; logo não finalizado; nome atual não é global; kit de marca incompleto.
16. **Backend futuro**: Stripe/webhook, custom claims, limites de plano server-side, push, cron de fechamento mensal e convites automáticos exigirão Functions/Blaze ou VPS; planejar orçamento e budget cap.
17. **Operação**: monitoramento de erros (ex.: Sentry free tier, validar), backups/export do Firestore, alertas de cota, status page/suporte, runbook de incidentes.
18. **Testes e qualidade**: unitários de domínio, componentes, E2E (cadastro → grupo → convite → tarefa → ranking), testes de regras Firestore, Lighthouse/axe, matriz de navegadores (Safari iOS, Chrome Android).
19. **Acessibilidade e i18n**: textos que expandem em inglês, tooltips por toque, foco/teclado, mensagens de erro, `aria-label`; validação automática de chaves e lint de literais.
20. **Freemium**: definir limites e paywall só depois de validar; agora só free, mas com modelo e telemetria prontos.
21. **Dados de tarefas e privacidade**: tarefas domésticas podem revelar rotina; não enviar nomes de tarefas para analytics; política de retenção ao excluir conta/grupo.
22. **Domínio/subdomínio**: decidir nome antes de configurar Auth (domínios autorizados), cookies, SEO, links de convite e e-mail.

---

## 6. Estrutura de repositório proposta (monorepo)

Decisão: **monorepo único no mesmo repositório**, com pnpm workspaces. App, landing, domínio, regras e CI evoluem juntos; PRs atômicos; um comando instala tudo.

```
pnpm-workspace.yaml
package.json                 # scripts raiz: lint, typecheck, test, build, i18n:check
apps/
  app/                       # Vite + React + TS + PWA (app.duotidy.com; dev em <project>.pages.dev)
  landing/                   # Astro estático + i18n + SEO/LLM (www.duotidy.com; dev em <project>.pages.dev)
packages/
  domain/                    # lógica pura: weekKey, acúmulo, scoring, fechamento mensal, tipos
  ui/                        # opcional: componentes/tokens compartilhados se landing usar React
  i18n/                      # catálogos compartilhados en/pt-BR e script de paridade
scripts/
  check-i18n.ts
firebase/
  firestore.rules
  firestore.indexes.json
.github/workflows/ci.yml
```

Regras do monorepo:
- App e landing têm deploys independentes (Cloudflare Pages/Firebase Hosting), mas compartilham CI e versão de Node/pnpm.
- `packages/domain` não importa React nem Firebase; testes puros e reutilizáveis no futuro app nativo.
- Landing e app não compartilham código de UI por padrão; compartilham tokens i18n/domain quando fizer sentido.
- O app Expo atual permanece no repositório durante a transição, sem misturar dependências Expo nos workspaces web; quando o PWA validar, remover ou arquivar o app antigo em branch/PR próprio.
- Root `package.json` orquestra: `pnpm -r lint`, `pnpm -r typecheck`, `pnpm -r test`, `pnpm --filter ... build`.

### 6.1 Estratégia de domínio (começar grátis, adicionar depois)

Sim, dá para começar sem comprar domínio e adicionar `duotidy.com` depois sem refazer código. Regras para não virar retrabalho:

1. **Deploy inicial grátis**: landing e app em subdomínios do provedor (ex.: `duotidy.pages.dev` e `app-duotidy.pages.dev`, ou `duotidy-landing.web.app` e `duotidy-app.web.app`). Custo R$ 0.
2. **Zero domínio hardcoded**: URLs de site/canonical/OG, links de convite e redirects vêm de variável de ambiente/config por ambiente (`SITE_URL`, `APP_URL`, `PUBLIC_APP_URL`). Nunca `"duotidy.com"` literal no código.
3. **Firebase Auth**: usar domínios autorizados do Firebase; ao adicionar domínio próprio, cadastrar `duotidy.com`, `www.duotidy.com`, `app.duotidy.com` no console. Sem troca de código; usuários existentes continuam válidos (Auth é por projeto, não por host).
4. **Cookies/sessão**: Firebase Auth usa storage/IndexedDB no cliente, não depende de cookie de domínio próprio. Se um dia houver cookie de sessão SSR, configurar no domínio final antes de emitir cookie; no MVP SPA não há cookie próprio.
5. **PWA**: `start_url`, `scope` e `manifest` relativos ao app (`/` no projeto do app), não presos ao domínio; ícones/OG image com URL configurável. Ao mudar para `app.duotidy.com`, o service worker reinstala normalmente; usuários que instalaram via `*.pages.dev` precisam reinstalar o PWA no novo endereço (limitação de origem do browser) — por isso, se comprar domínio, migrar **antes** de divulgar/publicar o PWA.
6. **SEO**: landing só deve ser divulgada/indexada no domínio final; começar com `noindex` no staging/subdomínio grátis, `robots.txt` bloqueando, Search Console só após domínio próprio. Evita indexar URL provisória e perder autoridade.
7. **Links de convite**: sempre montados a partir de `APP_URL`; ao trocar domínio, tokens existentes continuam válidos (o token fica no Firestore, não na URL). Links antigos em `*.pages.dev` podem redirecionar via redirect do provedor/Cloudflare para o domínio novo.
8. **E-mails do Firebase Auth**: no MVP usam domínio padrão do Firebase; quando houver domínio próprio + SMTP/Function (fase posterior), configurar SPF/DKIM/DMARC e trocar templates.
9. **Custo de migração**: DNS + configurar domínio customizado no host + Auth authorized domains + env vars + redirect 301. ~1–2 h, sem alteração de schema de dados.

---

## 7. Etapas

### Fase 0 — Decisões e fundação

#### Etapa 0 — Descoberta, marca e decisões de produto
Objetivo: fechar decisões que mudam esquema/UI antes de codar.

Entregáveis:
- Nome comercial escolhido + domínio + checagem de marca/handles (pesquisa em §4.1; decisões recomendadas já registradas).
- Pontuação corrigida: múltiplos de 2 (fácil 6, médio 10, difícil 20, heroico 40).
- Modelo corrigido: `completions` em coleção separada, limite de 2 membros em regra/transação, ciclo de vida de conta/remoção/admin, convite com token/expiração/uso único/revogação.
- Idioma raiz da landing, timezone inicial, região Firestore.
- Documento de privacidade/termos em rascunho e política de dados.
- Lista de limites free (mesmo sem paywall).

DoD:
- [x] Decisões registradas em `docs/DECISIONS.md` (ou seção neste plano).
- [x] Nome/domínio validados com evidência (marca, domínio, busca); shortlist e paleta acessível registradas em §4.
- [x] Escopo do MVP fechado: sem push, sem pagamento, sem backend próprio; monorepo com `apps/app` e `apps/landing` definido.
- [x] Rascunho de privacidade/termos e lista de limites free concluídos na Etapa 9 (revisão jurídica formal continua recomendada antes de cobrar).

QA Test Path: revisão humana das decisões; nenhum código.

#### Etapa 1 — Scaffold web, tooling e CI
Objetivo: base executável e verificável.

Entregáveis:
- Monorepo pnpm: `apps/app` Vite + React + TS strict; `apps/landing` Astro; `packages/domain`, `packages/i18n`.
- ESLint/Prettier, Vitest, scripts raiz `lint`, `typecheck`, `test`, `build`, `i18n:check`.
- GitHub Actions rodando checks em PR.
- `.env.example` (Firebase), sem segredos no repo.

DoD:
- [x] `pnpm install`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` passam.
- [ ] CI verde em PR de teste. (workflow criado; sem PR aberto ainda)
- [x] Build do app gera `manifest.webmanifest` e service worker via `vite-plugin-pwa`.

QA Test Path: abrir `app` buildado localmente e ver página inicial.

#### Etapa 2 — Design system, identidade e shell responsivo
Objetivo: UI mobile-first acessível antes das regras de negócio.

Entregáveis:
- Tokens de cor acessíveis derivados da identidade; contraste validado.
- Componentes primitivos: Button, Input, Card, Modal, Tooltip, Toast, Tabs, Avatar; CSS Modules.
- Layout responsivo; tema claro; foco/teclado.
- Logo/ícones PWA/favicon/OG em versão final ou provisória consistente.
- Storybook opcional; testes de componentes e axe para primitivos.

DoD:
- [x] Testes de contraste passam (AA para texto normal, 4,5:1).
- [x] Componentes renderizam em 320/375/768/1280 sem overflow.
- [x] Navegação por teclado e labels de formulário verificadas.
- [x] `vite build` inclui ícones e manifest válidos.
Notas: avatar/icon "DuoTidy" provisório gerado de SVG; axe automatizado não instalado ainda (verificação por teste de acessibilidade + Chrome DevTools).

QA Test Path: página de preview com componentes em 375 px e 1280 px, teclado + leitor de tela básico.

### Fase 1 — Núcleo do produto

#### Etapa 3 — Autenticação e perfil
Objetivo: conta completa com Firebase Auth.

Entregáveis:
- Firebase project Spark, Auth email/senha, domínios autorizados.
- Telas: cadastro, login, recuperar senha, redefinir senha, verificação de e-mail, logout, troca de senha, exclusão de conta.
- Contexto de auth e rotas protegidas; `users/{uid}`; preferência de idioma/timezone.
- Tratamento de erros traduzido; proteção contra enumeração; App Check planejado/configurado.
- Testes com Firebase Auth Emulator + unit/component.

DoD:
- [x] Fluxo cadastro → verificação → login → reset → login funciona no emulator.
- [x] Usuário anônimo não acessa rotas privadas.
- [x] Excluir conta remove usuário do Auth e dados próprios conforme política.
- [x] Nenhum texto hardcoded nas telas de auth (lint i18n verde).
Notas: `pnpm auth:smoke` cobre signup → perfil → verificação → login → reset → login → delete; `pnpm rules:test` cobre `users/{uid}`; App Check fica para a Etapa 11. Emulator exige JDK 21+ (instalado em `~/.jdks/jdk-21.0.13.1+2`).

QA Test Path: criar conta nova, sair, pedir reset, redefinir, entrar; testar rota privada deslogado.

#### Etapa 4 — Grupos, convites e admin
Objetivo: ciclo de vida do grupo com segurança.

Entregáveis:
- Criar grupo (criador = admin), estado sem grupo, onboarding.
- Gerar convite (token 128+ bits, expiração, uso único), tela de convite, solicitação de entrada, aprovação/recusa pelo admin.
- Admin remove membro; membro sai; admin exclui grupo; regras de limite de 2 membros.
- `firestore.rules` + `firestore.indexes.json`; testes de regras no emulator para permitido/negado.
- Listeners em tempo real; tratamento de acesso revogado.

DoD:
- [x] Admin cria grupo e vê código/link de convite.
- [x] Segundo usuário solicita entrada; admin aprova; ambos veem o grupo.
- [x] Terceiro usuário não consegue entrar; token expirado/usado é rejeitado.
- [x] Usuário comum não consegue alterar `adminUid`, remover outro membro ou ler grupo alheio (testes de regras).
- [x] Admin remove membro; removido perde acesso às regras e à UI.
Notas: `pnpm group:smoke` cobre create→invite→request→approve→remove→access revoked; `pnpm rules:test` cobre 16 cenários (users, groups, invites, joinRequests). Fluxo de remoção limpa `joinRequests` do removido; `users/{uid}.groupId` é limpo pelo próprio removido ao detectar perda de acesso.

QA Test Path: conta A cria grupo; conta B abre convite; A aprova; A remove B; B recarrega e não vê grupo.

#### Etapa 5 — Domínio de tarefas e persistência
Objetivo: portar comportamento atual com modelo corrigido.

Entregáveis:
- Tipos e utilitários puros: `getWeekKey`, `getDayWeekKey`, `getVisibleTasks`, `isCompletedForDay`, ranking/scoring, fechamento mensal por timezone.
- CRUD de tarefas; toggle de conclusão em transação; `completions` em coleção separada; arquivamento.
- Testes unitários de acúmulo, múltiplos dias, recorrência, não recorrente, virada de semana, placar, ambos split/completer.
- Testes de integração com Firestore Emulator para transações concorrentes.

DoD:
- [x] Testes de paridade com lógica atual (incluindo casos de acúmulo) passam; pontos múltiplos de 2 (6/10/20/40) e split exato coberto.
- [x] Toggle duplo concorrente não duplica pontos (teste de transação).
- [x] Documento de tarefa não cresce ilimitadamente com semanas.
- [x] Fechamento de mês grava `monthlyResults/{YYYY-MM}` uma única vez e zera scores.

QA Test Path: criar tarefa recorrente seg/qua, concluir, ver acumulação em dia seguinte, simular troca de mês.

#### Etapa 6 — Telas de tarefas, tooltips e i18n
Objetivo: UI completa do dia a dia com tradução validada.

Entregáveis:
- Home com abas de dias, lista de tarefas, pendentes/concluídas, estados vazios/carregando/erro, offline.
- Criar/editar/excluir tarefa; pickers de dias, recorrência, responsável, pontuação e dificuldade.
- Tooltips/ajuda contextual acessíveis em cada opção.
- `i18next` + `react-i18next`; catálogos `en`/`pt-BR`; seletor de idioma; persistência.
- Script `i18n:check` e regra de lint contra literais; testes de paridade.
- Testes de componentes e E2E básico.

DoD:
- [x] Criar/editar/excluir/concluir/desconcluir tarefa funciona em todos os dias.
- [x] Tooltips abrem por hover, foco e toque; texto traduzido.
- [x] `i18n:check` falha se uma chave faltar/vazia/placeholder divergente; lint falha com texto hardcoded.
- [x] UI em 320 px não quebra; ações não dependem de hover/swipe exclusivo.

QA Test Path: fluxo completo de tarefa nos dois idiomas, incluindo tooltip e recarregamento.

#### Etapa 7 — Leaderboard e histórico mensal
Objetivo: ranking atual + vencedores dos últimos meses com pontos.

Entregáveis:
- Tela de ranking: mês atual, placar, líder/empate, destaque "você".
- Histórico de meses anteriores: vencedor(es), pontos, empate, estado vazio.
- Integração com fechamento mensal da Etapa 5; timezone do grupo.
- Testes de componentes e transações de virada de mês; E2E do ranking.

DoD:
- [x] Mês atual mostra scores corretos; empate mostra ambos.
- [x] Após virada de mês, mês anterior aparece no histórico com pontos congelados.
- [x] Remover membro não apaga histórico de meses fechados.
- [x] Ranking responsivo e acessível em 320 px.

QA Test Path: popular dois meses (via emulator/seed), abrir ranking e conferir vencedores/pontos.

### Fase 2 — Aquisição, confiança e polimento

#### Etapa 8 — Landing page, SEO, conteúdo e LLMs
Objetivo: porta de entrada indexável e conversora.

Entregáveis:
- Astro SSG; páginas `en` e `pt-BR`; home, como funciona, funcionalidades, FAQ, grátis/futuro, privacidade, termos, guias.
- CTA para `app.duotidy.com` (ou `APP_URL` configurado); links de convite no app.
- SEO técnico completo (títulos, descriptions, canonical, hreflang, OG, sitemap, robots, JSON-LD, RSS opcional).
- `llms.txt` e conteúdo Q&A; política de crawlers de IA.
- Imagens otimizadas, sem JS bloqueante; Lighthouse CI com budgets.
- Search Console/Bing e verificação de sitemap.

DoD:
- [x] Lighthouse mobile: Performance ≥ 90, SEO = 100, Accessibility ≥ 95 (ou thresholds acordados).
- [x] Sitemap e hreflang validados; ambas as línguas renderizam sem JS.
- [x] JSON-LD validado sem erros; `llms.txt` acessível em `/llms.txt`.
- [x] App subdomain e páginas de convite têm `noindex`.
- [x] Nenhum texto hardcoded fora do catálogo i18n da landing.

QA Test Path: abrir landing em EN/PT, desabilitar JS, inspecionar head/JSON-LD/sitemap, rodar Lighthouse.

#### Etapa 9 — Analytics, consentimento e páginas legais
Objetivo: medir uso sem violar privacidade.

Entregáveis:
- Camada `analytics.ts` + provedor escolhido; eventos do funil e produto.
- Banner/consentimento (se necessário), preferência persistida, opt-out.
- Eventos sem PII; documentação do esquema.
- Páginas de privacidade/termos finais revisadas; contato de suporte; política de exclusão/exportação.
- Testes manuais/unitários de no-op sem consentimento.

DoD:
- [x] Nenhum evento é enviado antes do consentimento (quando exigido).
- [x] Eventos do funil disparam uma vez por ação sem dados sensíveis.
- [x] Páginas legais acessíveis na landing e no app; links funcionam.
- [x] Analytics da landing não bloqueia renderização nem indexação.

QA Test Path: aceitar/recusar consentimento, executar cadastro/tarefa e conferir eventos no provedor.

#### Etapa 10 — PWA, offline, acessibilidade e responsividade
Objetivo: experiência instalável e confiável em mobile.

Entregáveis:
- Manifest/ícones/maskable/apple meta; prompts de instalação onde suportado.
- Service worker com shell offline e atualização controlada; Firestore offline persistence.
- Auditoria responsiva 320/375/768/1280; teclado; leitores de tela; axe; contraste; `prefers-reduced-motion`.
- Testes em Safari iOS e Chrome Android (dispositivo real ou emulador).

DoD:
- [x] App instala como PWA; abre offline com shell e dados em cache do Firestore. (manifest/SW/shell offline validados por `pnpm pwa:check` em Chromium; estado offline + tarefas visíveis em E2E; dados em cache do Firestore usam persistence multi-tab — validação em dispositivo real pendente.)
- [x] Axe sem violações críticas/sérias nas telas principais. (`e2e/a11y.spec.ts`: 0 violações critical/serious.)
- [x] Nenhum overflow horizontal nos 4 breakpoints. (`e2e/a11y.spec.ts`: 320/375/768/1280.)
- [x] Atualização de SW não prende o usuário em versão antiga. (modo `prompt`, `SKIP_WAITING` só sob ação do usuário; `PwaManager` mostra banner Recarregar/Depois.)

QA Test Path: instalar PWA no celular, desligar rede, abrir shell; rodar axe nas telas principais.

### Fase 3 — Lançamento e operação

#### Etapa 11 — Deploy, segurança e observabilidade
Objetivo: colocar online com custo controlado.

Entregáveis:
- Cloudflare Pages/Firebase Hosting: landing na raiz, app em subdomínio, HTTPS. Fase inicial em subdomínio grátis do provedor (ver §6.1); domínio customizado `duotidy.com`/`www.`/`app.` quando comprado, com Auth authorized domains e envs atualizados.
- Headers de segurança (CSP, HSTS, X-Content-Type-Options, Referrer-Policy), cache correto.
- Deploy das Firestore rules/indexes; App Check; quotas/alertas; budget cap documentado.
- Monitoramento de erros (ex.: Sentry, validar free tier) e backup/export do Firestore.
- Runbook de rollback e resposta a incidente.

DoD:
- [x] Ambos os sites acessíveis via HTTPS (subdomínio grátis no MVP; domínios finais após compra do domínio). URLs não hardcoded; troca de domínio só exige config.
- [x] Regras negam acessos indevidos em produção (smoke test).
- [x] CSP não bloqueia Firebase/Auth/analytics legítimos; console sem erros críticos.
- [x] Backup/export agendado ou procedimento documentado; alerta de cota configurado. (backup manual documentado + script; alerta de cota: acompanhamento no console/Usage — não há alerta automático no Spark)
- [x] Custo mensal esperado = domínio + R$ 0 de infraestrutura (Spark).
Notas: App Check não ativado por falta de chave reCAPTCHA v3 — código pronto (`VITE_RECAPTCHA_SITE_KEY`), passos em `docs/RUNBOOK.md`. Monitoramento de erros via console (Sentry não provisionado). Limpeza dos dados de smoke feita no Firestore/Auth.

QA Test Path: abrir landing e app em produção, criar conta, criar grupo, convidar segunda conta, concluir tarefa.

#### Etapa 12 — Launch readiness
Objetivo: validar produto, marca e canais antes de divulgar.

Entregáveis:
- Checklist de lançamento: nome/domínio/marca, privacidade/termos, suporte, analytics, SEO, PWA, custos.
- Seed/dados de teste; contas de teste; QA completo em EN/PT.
- Landing publicada e indexável; Search Console sem erros críticos; sitemap enviado.
- Estratégia inicial de conteúdo/backlinks e acompanhamento de KPIs (sem prometer resultados de LLM).
- Documento de limites conhecidos do MVP (sem push, sem pagamento, sem backend próprio).

DoD:
- [x] QA E2E completo passa em produção nos dois idiomas. (smoke `scripts/prod-e2e-smoke.mjs`: fluxo completo em `en` e `pt-BR`, `errors: []`, com limpeza automática dos dados de teste)
- [x] Nenhum texto faltando em EN/PT; `i18n:check` verde. (`app 224 keys, landing 225 keys in en, pt-BR`)
- [x] Lighthouse/SEO/acessibilidade dentro das metas. (landing EN/PT 100/100/100/100; app `/login` 93/100/100/bp 100)
- [x] Custos e cotas conferidos; nenhum recurso pago ativado sem decisão explícita. (Spark, sem cartão; cotas em `docs/LAUNCH.md`)
- [x] Plano de rollback e contato de suporte prontos. (`docs/RUNBOOK.md`, `docs/LAUNCH.md`)

QA Test Path: rodar checklist de lançamento de ponta a ponta com duas contas reais.

### Fora do MVP (backlog explícito)

- Push notifications/lembretes 06:30 e 20:00 (exige Web Push + servidor/VAPID; iOS só com PWA instalado).
- Pagamento/assinatura (Stripe/webhook/Cloud Functions ou backend).
- Limites freemium server-side e paywall.
- Login social, 2FA, troca de e-mail.
- Backend próprio/VPS.
- App nativo (Expo/React Native) — só depois de validar; consumirá o mesmo backend/domínio.
- Histórico além de meses fechados, exportação, integrações, widgets.

---

## 8. Gates de qualidade (por etapa)

Gate 1 — Checks:
- [ ] `lint`, `typecheck`, `test`, `i18n:check`, `rules:test` (quando houver regras), `build`.
- [ ] Testes das áreas alteradas + chamadores; E2E quando houver fluxo crítico.
- [ ] Revisão de segurança em regras Firestore e fluxo de auth.

Gate 2 — Convergência e revisão:
- [ ] Diff confere com o escopo da etapa; sem texto hardcoded; sem segredos.
- [ ] Revisão de acessibilidade, responsividade, SEO (quando landing) e custo.
- [ ] QA Test Path executado e registrado.

---

## 9. Skills, agentes e MCPs — recomendação

### Skills úteis (genéricas)
- `writing-plans`: usado para estruturar este plano.
- `hallmark`: landing/design anti-slop, útil na Etapa 8 e revisão visual.
- `verification-before-completion`: antes de declarar etapa concluída.
- `tdd`: para lógica de domínio/tarefas e transações.
- `diagnosing-bugs` / `frontend-debug`: quando houver bug de UI/estado.
- `code-review` / `security-reviewer` / `reviewer`: revisão de PR e regras Firestore.

### Skills que NÃO devem ser aplicadas como estão
- `front-task`, `front-dev`, `front-review`, `front-design`, `front-ship`, `front-pr-watch`: acopladas ao monorepo bet-app/NSX, design system e pipeline próprios. Usar só se o projeto adotar o mesmo stack e convenções; caso contrário criam atrito.
- `ts-lint`, `ts-format`, `create-component`, `create-pull-request`: regras voltadas a repositórios NSX específicos (oxlint/ESLint, packages/ui, template de PR). Definir convenções próprias neste repo.
- `run-local`, `native-preview`, `web-to-native-parity`: específicas do bet-app/nativo.

### Skills locais (instaladas no repo)

Criadas em `.omp/skills/` (descobertas como `native:project`; não precisam de plugin externo):
- `duotidy-web-conventions`: monorepo pnpm (`apps/app`, `apps/landing`, `packages/*`), stack, URLs por env, regra de domínio.
- `duotidy-i18n-check`: catálogos `en`/`pt-BR`, como adicionar string, gate de paridade e lint de literais.
- `duotidy-firebase-rules`: modelo de dados, regras de membro/admin/convite/completion, testes no emulator.
- `duotidy-task-domain`: semana ISO, acúmulo, pontos múltiplos de 2, split exato, `completions`, fechamento mensal/timezone.
- `duotidy-landing-seo-llm`: SEO técnico, JSON-LD, `llms.txt`, performance, indexação por ambiente.
- `duotidy-design-tokens`: paleta AA, tokens semânticos, acessibilidade, ícone/marca.

Skills já instaladas que servem sem alteração:
- `writing-plans`, `hallmark` (landing/design), `tdd`, `verification-before-completion`, `diagnosing-bugs`, `frontend-debug`, `code-review`, `repo-security-review`, `research`, `diagram-design`, `domain-modeling`, `wizard` (provisionamento Firebase/Cloudflare), `writing-for-agents`, `write-a-skill`.

Skills já instaladas que NÃO aplicar: `front-task`/`front-*` (monorepo NSX), `create-component`, `ts-lint`/`ts-format` (padrões NSX), `run-local`/`native-preview`/`web-to-native-parity` (bet-app/nativo), `betnacional_*`, `databricks-*`, `go-*`, `python-*`.

### MCPs avaliados
- **Chrome DevTools MCP** (já disponível via plugin base): loop de UI, rede, console, screenshots e responsividade; casa com `frontend-debug`.
- **Playwright** (`@playwright/test` + CLI, não MCP): E2E, screenshots responsivos, acessibilidade; reproduzível em CI.
- **Firebase CLI + Emulator Suite** (não é MCP): Auth/Firestore/rules locais; obrigatório no fluxo de regras.
- **Cloudflare MCP** (já ativo): Pages/DNS/domínio; usar quando deploy/domínio existirem.
- **Figma MCP**: só se houver handoff em Figma.
- **Context7 MCP** (opcional): docs atualizadas de Vite/Astro/Firebase.
- **PostHog MCP** (registrado para a Etapa 9, não instalar agora): servidor MCP oficial hospedado em `https://mcp.posthog.com/mcp`, roteia para região EU conforme a conta. Usar em modo CLI (`?mode=cli`) + read-only (`?readonly=true`) para eu consultar eventos/HogQL, funis, retenção, web analytics, insights salvos e flags sem escrever no projeto. Auth: OAuth (recomendado) ou personal API key com preset "MCP Server" escopada ao projeto. Uso do MCP é grátis; os dados consumidos entram no free tier do PostHog. Instalar quando o app tiver PostHog configurado e houver dados para analisar.
- **GitHub MCP** não é necessário: `gh` CLI resolve PR/CI.
- Não instalar MCPs de analytics/CRM/notion/databricks neste repo agora: ruído no contexto, sem uso no MVP. PostHog MCP fica registrado acima para a Etapa 9, não instalado.
- `shortcut`/`checkly` já configurados: sem uso neste projeto no MVP; deixar como estão, não conectar.

Recomendação: Chrome DevTools MCP + Playwright CLI + Firebase Emulator CLI; skills locais `duotidy-*` criadas; skills genéricas já instaladas (`hallmark`, `tdd`, etc.) são suficientes. Não instalar `front-team` neste repo.

---

## 10. Ordem de execução resumida

1. Etapa 0: fechar nome/domínio, pontuação múltipla de 2, completions, limite de grupo, remoção/admin, convite, privacidade, timezone (decisões já registradas nas §2, §4 e §5).
2. Etapas 1–2: scaffold, CI, design system acessível.
3. Etapas 3–4: auth → grupos/admin/convite com regras testadas.
4. Etapas 5–7: domínio de tarefas → UI/i18n/tooltips → leaderboard histórico.
5. Etapa 8: landing SEO/LLM (pode iniciar em paralelo após Etapa 0, com conteúdo e marca).
6. Etapas 9–10: analytics/legal → PWA/offline/acessibilidade.
7. Etapa 11: deploy do monorepo (apps/app + apps/landing), headers, regras, monitoramento, custo.
8. Etapa 12: checklist de lançamento e QA final.

Critério de sucesso do MVP: um casal consegue criar conta, criar grupo, convidar o parceiro, organizar tarefas recorrentes com acúmulo, ver o ranking atual e o histórico de meses, tudo em EN/PT, instalável como PWA, com landing indexável, analytics sem PII e custo de infraestrutura zero.
