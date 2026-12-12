<p align="center"><strong>LearningJ · Web</strong></p>
<p align="center"><em>A experiência web do aprendizado aberto — catálogo, estudo, avaliações, trilhas, certificados e Creator Studio em Angular 22.</em></p>
<p align="center"><a href="../../README.md">← Voltar ao README principal</a></p>

---

[Arquitetura e critérios comuns](../../README.md). Angular 22 com CLI, TypeScript strict, standalone, Signals, RxJS, Angular Router, formulários tipados (usar Signal Forms apenas se API estável e adequada), Angular Material/CDK seletivamente, CSS custom properties e design system próprio. Vitest como runner padrão, Playwright para E2E. SSR/hydration para catálogo e blog públicos quando validado, SPA para áreas privadas. Sem Docker. Uma aplicação, lazy loading por feature; sem microfrontends e sem NgRx obrigatório.

## Estrutura planejada

```text
src/app/
  core/                 # sessão BFF, HTTP, config pública, error handler
  shared/ui/            # componentes visuais acessíveis e tokens
  shared/util/
  layouts/              # public, student, creator, admin
  features/
    auth/               # navegação OIDC
    catalog/
    learning/
    creator/
    assessment/
    certificates/
    ai-tutor/
    challenges/
    community/
    blog/
    admin/
    themes/
```

Organizar cada feature em pages/components/data-access/models; evitar serviço global gigante. API clients tipados gerados ou validados por OpenAPI v1. HttpClient para requests normais, fetch streaming SSE com cancelamento para POST tutor. Signals para estado de interface, RxJS para fluxos, sem subscriptions órfãs. OnPush e track por ID; defer/lazy onde útil. Não expor chave de IA, client secret ou tokens em environment.ts, bundle, localStorage/sessionStorage. BFF same-origin com cookies e CSRF; interceptors não substituem autorização no servidor. Sem HTML arbitrário, sem bypassSecurityTrustHtml em entradas, Markdown sanitizado, CSP e links seguros. Acessibilidade, teclado, foco, reduced motion, contraste, navegação responsiva e estados loading/empty/error/offline.

## Páginas e fases

- [x] **W01 — Fundação e UI:** CLI Angular 22, Node/TS compatíveis, lockfile, lint/format, Vitest coverage, Playwright, layouts, tokens, tema base claro/escuro, componentes de formulário, dialog, table, toast, skeleton e error boundary. Aceite: build/testes, navegação responsiva e teclado, contraste e ausência de secrets. Concluída em 11/12/2026 — ver "Status comprovado — W01" ao final deste README.
- [x] **W02 — Autenticação e admin de acesso:** landing, login BFF, sessão/logout, perfil, pedidos de professor/pesquisador/autor, painel admin de roles/grants/organizações, revogação, guards de UX, CSRF. Rotas `/entrar`, `/app/perfil`, `/admin/acessos`. Aceite: refresh e logout funcionam; sem token no browser; 401/403 tratados; admin protegido também por backend. Concluída em 11/12/2026 — ver "Status comprovado — W02" ao final deste README. Contratos confirmados na F01.1: `GET /bff/csrf` responde `{"csrfToken"}`; `GET /bff/session` responde `{"authenticated", "subject", "displayName", "expiresAt"?, "user": {"id", "email", "displayName", "roles"}}`; `GET /api/v1/me/permissions` responde `{global, scoped}`; as permissões de UX são as reais do catálogo (`role:assign`, `user:manage`, `audit:read` etc. — `admin.access` não existe).
- [x] **W03 — Catálogo e Creator Studio:** `/cursos`, `/cursos/:slug`, `/creator`, `/creator/cursos`, `/creator/cursos/:id`, editor de curso/módulos/aulas/blocos ordenáveis, revisão, colaboradores, autosave com conflito (versão otimista), upload com progresso/status/quarentena, prévia privada, métricas, index-status e revisões. Aceite: fluxo completo real, validações, erros recuperáveis e bloqueio de publicação sem permissão. Concluída em 11/12/2026 — ver "Status comprovado — W03–W04" ao final deste README.
- [x] **W04 — Aprendizagem:** `/app`, `/app/meus-cursos`, `/app/estudar/:curso/:aula`, matrícula, progresso idempotente, navegação entre aulas, notas, favoritos e retomar. Aceite: estado persistido, download autorizado, idempotência e layout mobile. Concluída em 11/12/2026 — ver "Status comprovado — W03–W04" ao final deste README.
- [x] **W05 — Avaliações e trilhas:** editor de questões/quiz, tentativa com timer sincronizado com servidor, feedback conforme política, correção docente, trilhas, projetos, certificados e validação pública. Aceite: gabarito não presente no cliente antes da hora; tentativas e estados de erro testados.
- [x] **W06 — Tutor contextual (parte suportada pela F04):** chat contextual do curso/aula (embutido no estudo e em `/app/tutor/:courseId`), streaming SSE com botão parar, fontes citadas com material/revisão/locator e estado revogado (sem URL inventada: o contrato não traz URL de fonte), histórico com cursor, quota do dia, index-status e reindex no editor do criador, políticas de IA em `/admin/ia` (`ai:manage`), fallback extrativo offline rotulado. Aceite: stream cancelado libera recursos, conteúdo do modelo como texto (sem HTML), 429/503 tratados. Concluída em 12/12/2026 — ver "Status comprovado — W06" ao final deste README.
- [x] **Geração de autoria (A05/F05):** UI em `/creator/ia` (`ai:generate`) — criar job por tipo (questões, aula, flashcards, resumo, plano de estudo, desafio), polling limitado, revisão humana (aprovar/rejeitar), importação como rascunho, cancelamento, fallback offline rotulado e gabarito só ao dono na revisão. Nunca publica automaticamente. Concluída em 12/12/2026 junto da W07 — ver "Status comprovado — W07".
- [x] **W07 — Code Arena:** catálogo/detalhe em `/app/desafios`, enunciado/exemplos/testes públicos/limites, dicas progressivas e dica/revisão de IA, histórico de submissões, gestão em `/creator/desafios` (`challenge:manage`) com ai-drafts. Editor: textarea acessível (Tab, contador de bytes) — Monaco adiado por peso da dependência/budget, decisão registrada no componente; nenhum caso oculto no JS e nenhum código executado no cliente. Aceite: com `executionEnabled=false` submeter fica desabilitado com explicação e validar/publicar exibem 503/409 honestos. Concluída em 12/12/2026 — ver "Status comprovado — W07".
- [x] **W08 — Social/blog:** feed por cursor em `/app/comunidade` (criar/editar/remover post texto/código, compartilhar curso/certificado com opt-in, comentários, reações, salvar), perfil público `/usuarios/:userId` (seguir/bloquear/silenciar, editar meu perfil), blog público `/artigos` + `/artigos/:slug` com SEO do DTO, editor em `/creator/artigos` (coautoria, revisão editorial, agendamento UTC), fila `/admin/revisao-editorial` e moderação `/admin/moderacao` (`content:moderate`), grupos/fórum `/app/grupos` + `/app/topicos/:id` (solução aceita, busca, privado 404), denúncias e recurso em `/app/moderacao`. Markdown/LaTeX renderizados sem `innerHTML` (parser próprio para tokens Angular; XSS persistido/refletido testado). Sem SSR nesta aplicação — SEO aplicado no cliente e conteúdo privado nunca passa pela rota pública. Imagens em post e mensagens privadas não existem no backend e não foram inventadas. Concluída em 12/12/2026 — ver "Status comprovado — W08".
- [x] **W09 — Temas e notificações:** editor admin de tokens tipados com preview, JSON import/export, agendamento, rollback, preferências, gamificação e notificações. Aceite: tokens inválidos/fonte/URL não autorizada rejeitados, tema ativo via contrato comum, respeitar contraste e reduced motion. Concluída em 12/12/2026 — ver "Status comprovado — W09" ao final deste README.
- [x] **W10 — Qualidade e release:** performance, budgets, bundle analyzer, acessibilidade axe/Playwright, E2E jornadas aluno/criador/admin, SCA/secret scan, cache público e SSR quando habilitado; pipeline Jenkins. Aceite: metas do README raiz, build produção e testes reais. Concluída em 12/12/2026 — ver "Status comprovado — W10" ao final deste README. SSR não implementado (decisão registrada: sem base, custo/risco sem deploy real); cobertura de funções/branches segue abaixo da meta.

## Testes e comandos planejados

`npm ci`, `npm run lint`, `ng test --watch=false --coverage` (confirmar flags e builder da CLI 22), `npm run e2e`, `ng build --configuration production`. Configurar scripts equivalentes no package.json e cobertura 85% lines/statements/functions, 80% branches. Vitest/TestBed para componentes, services, guards, interceptors, pipes e sinais; HttpTestingController para HTTP, fixtures de contrato, timers falsos para UX, testes de erro e acessibilidade. Playwright em homologação para fluxos reais e sessões de roles distintas. Testar SSR sem dados privados no HTML/cache, mobile viewport e cancelamento de SSE. Não utilizar Karma/Jasmine como runner padrão. As fases W01 a W04 estão implementadas; as demais fases não estão.

## Status comprovado — W01 (11/12/2026)

Ambiente medido: Node 24.22.1, npm 10.9.4, Angular 22.3.3, CLI 22.3.1, Vitest 5, Playwright 1.66.0 (Chromium).

- `npm run build:prod` — OK; bundle inicial 311,15 kB (81,92 kB transferidos), dentro dos budgets (500 kB aviso / 1 MB erro).
- `npm test` — 30 testes, 30 passaram.
- `npm run test:coverage` — linhas 88,08%, statements 89,69%, funções 90,32%, branches 88,68% (meta: 85/85/85/80).
- `npm run e2e` — 11 passaram, 1 ignorado por design (menu móvel só existe no viewport móvel).
- `npm run lint` — sem erros. `npm run format:check` — sem divergências.
- Contraste: todos os pares de cores dos tokens ≥ 4,5:1 (WCAG 2.2 AA).
- Segredos: nenhum segredo no código-fonte; nenhum `bypassSecurityTrustHtml`; CSP via meta tag em `src/index.html`.
- Flags da CLI 22 confirmadas: `ng test --coverage --coverage-reporters=text --coverage-reporters=json-summary --coverage-reporters=html` e `ng test --watch=false`; o builder de testes é o Vitest (`@angular/build:unit-test`).

## Status comprovado — W02 (11/12/2026)

Ambiente medido: Node 24.22.1, npm 10.9.4, Angular 22.3.3, CLI 22.3.1, Vitest 5, Playwright 1.66.0 (Chromium). O backend (gateway G02 e Identity ID02–ID05) ainda não estava implementado no momento da medição; os testes de integração com o backend real ficam pendentes dele.

- `npm run build:prod` — OK; bundle inicial 372,85 kB (95,45 kB transferidos), dentro dos budgets (500 kB aviso / 1 MB erro).
- `npm test` — 97 testes, 97 passaram.
- `npm run test:coverage` — linhas 97,00%, statements 97,21%, funções 89,09%, branches 86,08% (meta: 85/85/85/80).
- `npm run e2e` — 21 passaram, 1 ignorado por design (menu móvel só existe no viewport móvel). Inclui: redirecionamento de `/app/perfil` e `/admin/acessos` sem sessão para `/entrar`, navegação ao BFF no login, erro honesto do perfil com API 503 e 401 invalidando a sessão.
- `npm run lint` — sem erros. `npm run format:check` — sem divergências.
- Sessão: cookie HttpOnly via BFF, sem token no browser; CSRF em memória (`GET /bff/csrf`, header `X-CSRF-Token` nas mutações); logout `POST /bff/logout`; refresh restaura a sessão sem bloquear a primeira renderização; 401 invalida o estado local e leva a `/entrar`.
- Segredos: nenhum segredo no código-fonte ou bundle; nenhum `bypassSecurityTrustHtml`; `localStorage` guarda só a preferência de tema (W01).
- Nota (F01.1): os formatos assumidos na medição de W02 foram substituídos pelos contratos reais — `GET /bff/csrf` responde `{"csrfToken"}`, `GET /bff/session` inclui `subject` e `user` com `roles`, `GET /api/v1/me/permissions` responde `{global, scoped}` e `admin.access` não existe (as permissões de UX são as reais do catálogo). A validação viva com o backend real fica pendente de execução na máquina do João.

## Status comprovado — W03–W04 (11/12/2026)

Ambiente medido: Node 24.22.1, npm 10.9.4, Angular 22.3.3, CLI 22.3.1, Vitest 5, Playwright 1.66.0 (Chromium). Backend E02–E05 implementado e publicado (head `614f90f7`); contratos conferidos item a item contra os DTOs Java e a seção "Endpoints v1 implementados (F02)" do README do education-service. A validação viva com o backend real fica pendente de execução na máquina do João (nesta VM não há backend/Keycloak/Postgres).

- `npm run build:prod` — OK; bundle inicial 475,57 kB (113,03 kB transferidos), dentro dos budgets (500 kB aviso / 1 MB erro).
- `npm test` — 229 testes, 229 passaram (37 arquivos).
- `npm run test:coverage` — linhas 95,71%, statements 95,62%, funções 87,00%, branches 80,20% (meta: 85/85/85/80).
- `npm run e2e` — 45 passaram, 1 ignorado por design (menu móvel só existe no viewport móvel). Inclui: catálogo com API 503 honesta, detalhe do curso para anônimo, redirecionamento de `/app/meus-cursos`, `/app/estudar/:curso/:aula` e `/creator` sem sessão, estudo com blocos e navegação, Creator Studio com permissão e sem permissão (leva a `/app/perfil`).
- `npm run lint` — sem erros. `npm run format:check` — sem divergências.
- Checagem de contrato: todos os endpoints, métodos, corpos de requisição e campos de resposta usados pela UI conferem com o backend (catálogo, autoria, materiais, matrícula, notas, favoritos, Creator Studio). Correção encontrada na checagem: o PATCH do editor repassa `categorySlug` e `prerequisiteIds` do curso carregado, porque o backend os substitui a cada PATCH — omiti-los apagaria a categoria e os pré-requisitos a cada autosave.
- Pendências conhecidas (não são defeitos da UI): na F03 o gateway passou a rotear
  `GET /api/v1/creator/dashboard`, `GET /api/v1/creator/review-queue` e
  `GET /api/v1/me/bookmarks`; o backend ganhou `GET /api/v1/courses/{id}/materials`
  (só VALIDATED), que o detalhe do curso passou a listar para o aluno matriculado.

## Status comprovado — W05 (11/12/2026)

Ambiente medido: Node 24.22.1, npm 10.9.4, Angular 22.3.3, CLI 22.3.1, Vitest 5, Playwright 1.66.0 (Chromium). Backend E06–E08 implementado e publicado (exceto o commit de docs); contratos conferidos item a item contra o `openapi.yaml` e os records Java (`AssessmentResponses`, `PathResponses`, `CertificateResponses`). A validação viva com o backend real fica pendente de execução na máquina do João (nesta VM não há backend/Keycloak/Postgres).

- `npm run build:prod` — OK; bundle inicial 489,54 kB (114,56 kB transferidos), dentro dos budgets (500 kB aviso / 1 MB erro). As rotas W05 são lazy-loaded (`loadComponent`); sem isso o bundle inicial passava de 550 kB.
- `npm test` — 321 testes, 321 passaram (47 arquivos).
- `npm run test:coverage` — linhas 96,66%, statements 96,03%, funções 85,00%, branches 80,88% (meta: 85/85/85/80).
- `npm run e2e` — 65 passaram, 1 ignorado por design (menu móvel só existe no viewport móvel). Inclui: verificação pública de certificado válida e inexistente, redirecionamento de `/app/avaliacoes/:quizId`, `/app/tentativas/:attemptId`, `/app/certificados` e `/trilhas` sem sessão, resumo do quiz sem gabarito, erro 409 de limite de tentativas, lista de certificados e de trilhas.
- `npm run lint` — sem erros. `npm run format:check` — sem divergências.
- Checagem de contrato: todos os endpoints, métodos, corpos e campos de resposta usados pela UI conferem com o backend real. Pontos confirmados no código Java: `correct`/`score`/`feedback` por questão só com FULL + GRADED e nota total só com política diferente de NONE + GRADED (`AttemptResponse.studentFrom`); `manualPending` é `status == SUBMITTED`; opções da tentativa sempre com `correct: null`; `late` e nota calculados no servidor; reenvio idempotente; validação de opções por tipo (`QuestionVersion.validateOptions`); publicar quiz exige ao menos uma questão; entrega de projeto exige ao menos um curso concluído; verificação pública distingue ACTIVE, REVOKED e NOT_FOUND.
- Segurança do aceite: gabarito não presente no cliente antes da hora — a UI do aluno nunca calcula acerto no cliente e só exibe o que o backend devolveu; sem `bypassSecurityTrustHtml`; URL de portfólio só como link externo com `rel="noopener"`; sem segredos no bundle.
- Pendências conhecidas (não são defeitos da UI): o backend não tem `GET /creator/paths` (lista de trilhas próprias do criador) — a página do criador lista as trilhas publicadas e as criadas na sessão; não há endpoint de lista de quizzes publicados de um curso para o aluno — a avaliação é aberta pelo link direto do quiz.

## Status comprovado — W06 (12/12/2026)

Backend F04 publicado (knowledge K02–K05, ai A02–A04, gateway); contratos conferidos item a item contra os `openapi.yaml` e os records Java (`AiResponses`, `AiRequests`, `IndexStatusResponse`, `ReindexResponse`, eventos SSE de `ConversationController`/`TutorUseCase`). A validação viva com o backend real segue pendente na máquina do João.

- Tutor: conversas próprias por curso/aula, histórico paginado por cursor opaco (páginas de mensagens anteriores), ações ASK/EXPLAIN/SUMMARIZE/EXAMPLE, streaming SSE via fetch (credentials same-origin + `X-CSRF-Token` em memória), botão parar com `AbortController`, citações com locator/material/revisão/revogado, resposta sem evidência sinalizada, fallback `offline-extractive` rotulado, quota de `/api/v1/ai/me/usage`, erros pré-stream 400/403/404/429 `quota_exceeded`/503 `queue_full` e evento `error` tratados.
- Creator: index-status do knowledge-service por material (estado, revisão, trechos, falha) e reindex com polling limitado (10 × 3s) e quota 429 tratada, no editor de curso.
- Admin: políticas de IA em `/admin/ia`, protegidas pela permissão real `ai:manage` (guard de UX; backend nega 403 sem ela), limites espelhando a validação do ai-service.
- `npm run build:prod` — OK; bundle inicial 457,49 kB (110,99 kB transferidos), dentro dos budgets. Tutor e políticas são lazy; o editor de curso também passou a lazy e o tutor no estudo usa `@defer`.
- `npm test` — 349 testes, 349 passaram (53 arquivos). `npm run test:coverage` — linhas 95,49%, statements 94,75%, funções 83,96%, branches 79,88% (meta 85/85/85/80; funções/branches ligeiramente abaixo).
- `npm run e2e` — 75 passaram, 1 ignorado por design. Inclui tutor com quota/fallback/fonte, 429, políticas de IA com e sem `ai:manage`.
- `npm run lint` — sem erros. `npm run format:check` — divergência pré-existente apenas no `README.md` da raiz (não tocado nesta fase além do status).
- Pendências: geração de autoria (A05/F05, sem endpoints); validação viva E2E contra gateway/Keycloak/PostgreSQL/Redis reais.

## Status comprovado — W07 + autoria IA (12/12/2026)

Contratos conferidos item a item contra os `openapi.yaml` do ai-service
(generations/code-arena) e do education-service (challenges/submissions/
ai-drafts). Atenção: as rotas do gateway para `creator/challenges`,
`creator/ai-drafts`, `ai/generations` e `ai/code-arena` foram implementadas
no backend, mas o push do gateway estava pendente de aprovação — em runtime
real podem responder 404 até publicar; a UI exibe essa indisponibilidade sem
mockar sucesso. Validação viva segue pendente na máquina do João.

- Autoria IA (`/creator/ia`, guard `ai:generate`): jobs QUIZ/LESSON_DRAFT/
  FLASHCARDS/SUMMARY/STUDY_PLAN/CHALLENGE com `Idempotency-Key`, polling
  limitado (20 × 3s), revisão humana, importação como rascunho, cancelamento;
  provider/model/fallback exibidos, conteúdo do modelo como texto, gabarito
  só no detalhe do dono; erros 403/409 (`idempotency_conflict`,
  `invalid_job_state`)/429 `quota_exceeded`/503 (`queue_full`,
  `education_import_unavailable`) tratados por `code`.
- Code Arena aluno (`/app/desafios`, `/app/desafios/:challengeId`): só
  desafios PUBLISHED, DTO sem testes ocultos/solução, exemplos e testes
  públicos, limites, editor acessível com starter Java, dicas progressivas
  por nível, dica de IA (níveis 1–3) e revisão de código com IA (só com
  `ai:generate`), histórico com veredito/resultados públicos e contagem de
  ocultos. Com `executionEnabled=false` (gate R04) o botão de submeter fica
  desabilitado com explicação; submissão (quando habilitada) é 202 async com
  `Idempotency-Key` e polling limitado. Nenhum código roda no cliente.
- Gestão (`/creator/desafios`, guard `challenge:manage`): criar/editar
  (nova versão invalida validação), enviar para revisão, revisar,
  validar/publicar exibindo 503 `challenge_execution_disabled` e 409
  `challenge_validation_required` honestos; lista de ai-drafts importados.
  Testes ocultos e solução de referência só aparecem nesta tela.
- Editor: Monaco não entrou nesta fase (dependência pesada, fora das
  instaladas, risco ao budget) — textarea monoespaçado acessível com a mesma
  interface, pronto para troca futura. Não é Monaco e não é apresentado como tal.
- `npm run build:prod` — OK; bundle inicial 461,73 kB (112,01 kB
  transferidos), dentro dos budgets; páginas novas são lazy.
- `npm test` — 375 testes, 375 passaram (58 arquivos).
  `npm run test:coverage` — linhas 93,84%, statements 92,79%, funções
  80,37%, branches 77,21% (meta 85/85/85/80; funções/branches abaixo).
- `npm run e2e` — 87 passaram, 1 ignorado por design. Inclui arena com flag
  desativada, catálogo vazio (gate R04), autoria com fallback/gabarito/
  aprovação, guards `ai:generate` e 503 na gestão.
- `npm run lint` — sem erros. `npm run format:check` — divergência
  pré-existente apenas no `README.md` da raiz.
- Pendências: publicar rotas do gateway da F05; Monaco lazy-loaded;
  validação viva E2E; execução real depende do gate R04 do runner.

## Status comprovado — W08 (12/12/2026)

Contratos conferidos contra o `openapi.yaml` e os DTOs Java do
community-service (47 paths C02–C05). Divergências OpenAPI × Java
encontradas e seguidas pelo Java real: `GET /creator/articles`,
`GET /creator/articles/review-queue` e `GET /groups` retornam lista (não
página por cursor); `DELETE /groups/{id}/membership` e
`DELETE /posts/{id}/save` retornam 204 sem corpo. Públicos sem auth:
`GET /articles`, `/articles/{slug}`, `/users/{id}/profile`.

- Social: feed cronológico por cursor opaco com merge sem repetição,
  post texto/código com visibilidade e compartilhamento opt-in,
  comentários por cursor, reações idempotentes, salvar/salvos,
  seguir/bloquear/silenciar idempotentes, perfil público mínimo sem
  e-mail e edição do próprio perfil.
- Blog: lista pública por tag/cursor, leitura por slug com
  title/meta/OG do campo `seo` do DTO, editor Markdown com prévia
  segura, coautoria/editor, submit-review, publicação só após APPROVED,
  agendamento UTC (SCHEDULED já visível é tratado), DOI/BibTeX como
  texto, revisões e histórico de revisão; fila editorial só com
  `content:moderate`.
- Grupos/fórum: lista/busca/criar, detalhe com membros, entrar/sair,
  editar (dono), tópicos por cursor, respostas, solução aceita,
  fechar, editar/remover; grupo privado 404 tratado sem vazar.
- Moderação: denunciar post/comentário/artigo/tópico/resposta, minhas
  denúncias, ações contra meu conteúdo com recurso do autor, painel
  com fila de casos anonimizados, ação proporcional com motivo e
  decisão de recursos (OVERTURNED restaura) — só `content:moderate`.
- Segurança: nenhum `innerHTML`/`bypassSecurityTrustHtml`; Markdown e
  LaTeX viram tokens renderizados por interpolação (script/onerror/
  iframe/javascript: viram texto inerte; imagens não são carregadas).
  Sem SSR: SEO é aplicado no cliente; conteúdo privado não é exposto
  em rota pública nem cacheado pela UI.
- `npm run build:prod` — OK; bundle inicial 468,47 kB (113,25 kB
  transferidos), dentro dos budgets; páginas W08 são lazy.
- `npm test` — 398 testes, 398 passaram (61 arquivos).
  `npm run test:coverage` — linhas 80,55%, statements 78,53%, funções
  65,38%, branches 68,69% (meta 85/85/85/80; abaixo da meta nesta fase,
  registrado — as páginas novas têm muitos ramos de UI ainda sem spec).
- `npm run e2e` — 99 passaram, 1 ignorado por design. Inclui feed com
  XSS neutralizado, blog público com SEO/LaTeX, grupo privado 404 e
  moderação com/sem `content:moderate` (desktop e mobile).
- `npm run lint` — sem erros. `npm run format:check` — divergência
  pré-existente apenas no `README.md` da raiz.
- Pendências: SSR/hydration do blog público (não há infraestrutura);
  renderização tipográfica de LaTeX (hoje texto seguro em `<code>`);
  validação viva E2E contra gateway/Keycloak/PostgreSQL/Redis reais.

## Status comprovado — W09 (12/12/2026)

Contrato conferido no OpenAPI do community-service (72 paths, C06–C08) e nos DTOs
Java antes de codar. Entregue:

- **Tema ativo comum**: ao iniciar (com ou sem sessão) e ao mudar modo/preferência,
  busca `GET /themes/active?mode=LIGHT|DARK`, valida estritamente no cliente (chaves
  exatas, cores `#RRGGBB`, fonte/densidade/easing de allowlist, faixas do contrato,
  assets só por `assetId` interno, contraste texto/secundário/sobre-primária ≥ 4,5:1
  e primária/destaque ≥ 3:1) e aplica os tokens um a um como custom properties —
  sem `innerHTML`, sem bypass, sem URL remota. Inválido/indisponível mantém o
  fallback JJNex local (escuro alinhado ao seed do backend `#050D1F`/`#0A1830`/
  `#38BDF8`/`#22D3EE`). Preferência da conta (`seasonalEnabled`, `reducedMotion`,
  `preferredMode`) convive com a escolha local de modo; banner sazonal discreto
  quando tema sazonal/campanha está ativo e permitido; reduced motion da conta, do
  tema ou do sistema zera as transições.
- **Notificações** (`/app/notificacoes`): badge de não lidas no header (uma linha em
  1440px), lista por cursor sem duplicar, filtro não lidas, marcar lida/todas,
  datas pt-BR, estados vazio/erro e preferências (categorias, e-mail, digest
  NONE/DAILY/WEEKLY, fuso IANA validado; SYSTEM/MODERATION forçadas no app).
- **Gamificação** (`/app/gamificacao`): XP/nível/progresso, sequência sem punir
  pausa, medalhas bloqueadas/desbloqueadas, metas CRUD, leaderboard somente opt-in
  e preferências de ranking/compartilhamento/fuso.
- **Admin de temas** (`/admin/temas`, guard UX `theme:manage`): lista, criar/editar/
  arquivar, editor de tokens tipado claro+escuro (cores, tipografia allowlist,
  spacing/radius/motion/assets), preview local e preview do backend com ratios de
  contraste, versões, publish/rollback desativados sem `theme:publish`, agenda em
  UTC com fuso de exibição, import/export JSON com validação e erros honestos
  (campos desconhecidos, fonte/URL/CSS rejeitados no cliente; servidor é a autoridade).
- Rotas lazy novas: `/app/notificacoes`, `/app/gamificacao`, `/app/aparencia`,
  `/admin/temas` (33 rotas lazy no total); navegação no menu "Mais".

Medições reais (12/12/2026, nesta máquina):

- `npm run build:prod` — OK; bundle inicial 504,13 kB (121,31 kB transferidos),
  4,13 kB acima do budget de aviso de 500 kB (pendência registrada).
- `npm test` — 433 testes, 433 passaram (66 arquivos).
- `npm run test:coverage` — linhas 81,13%, statements 78,88%, funções 64,24%,
  branches 68,74% (meta 85/85/85/80 — abaixo das metas; linhas acima dos 80,70%
  do polimento, funções abaixo dos 65,77%).
- `npm run e2e` — 109 testes passando, 1 ignorado por design (desktop + mobile),
  incluindo as jornadas W09 com mocks de contrato.
- `npm run lint` — limpo. `npm run format:check` — limpo após formatar o README raiz.
- Screenshots finais regenerados fora do repo (`screenshots-f07/`, 15 PNGs com
  mocks de contrato, incluindo notificações, gamificação, aparência, admin de
  temas e notificações mobile) e inspecionados visualmente um a um.
- Pendências honestas: validação viva de ponta a ponta contra gateway/Keycloak/
  Redis/PostgreSQL reais continua pendente na máquina do João; execução de código
  segue desativada (gate R04 não aprovado); cobertura e bundle inicial abaixo das
  metas acima.

## Status comprovado — W10 (12/12/2026)

- Bundle inicial: 504,13 kB → **354,94 kB** (transferido 121,31 → 93,20 kB) com
  lazy-load das 11 páginas eager restantes (44 rotas lazy; home/layouts eager).
  Budget apertado: aviso 400 kB, erro 500 kB. `npm run analyze` gera
  `dist/frontend/browser-stats.json`. Tema JJNex e `inlineCritical=false`
  preservados.
- `npm test` — 443 testes, 443 passaram. Cobertura: linhas 86,06% (meta 85%),
  statements 83,60%, funções 69,70%, branches 71,52% (metas 85/85/80 ainda não
  atingidas; specs novos cobrem grupos/tópico/perfil público/artigos/minha
  moderação/post-card, que estavam em ~0–33%).
- `npm run e2e` — 129 passaram, 1 ignorado por design (desktop + mobile),
  incluindo axe WCAG 2.1 A/AA sem violações em 7 rotas principais e jornadas
  encadeadas aluno/criador/admin com mocks de contrato.
- SCA: `npm audit` bloqueado na VM (403 policy do registry) — gate configurado
  no Jenkins (`npm run audit`); secret scan por grep sem achados; ESLint 10.17.0;
  TypeScript 7 fora da matriz Angular 22, não atualizado.
- `Jenkinsfile` na raiz como artefato revisável (deploy comentado, TODO de
  host/domínio/TLS). Cache público documentado no README raiz (assets com hash
  immutable, `index.html` no-cache, `/api` e `/bff` no-store). SSR adiado com
  justificativa registrada. Validação viva e deploy dependem do João.
