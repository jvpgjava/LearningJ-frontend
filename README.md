# LearningJ — Frontend (Angular 22)

Aplicação web da plataforma educacional aberta LearningJ: cursos, materiais, avaliações,
certificados, trilhas, IA contextual, desafios de programação, blog e rede social — sem
paywall. A especificação completa do componente está em
[apps/web/README.md](apps/web/README.md).

## Stack

- Angular 22.3.3, TypeScript estrito, standalone, Signals, RxJS
- Vitest 5 (unitários + cobertura), Playwright (E2E), ESLint + Prettier
- Node 24.22.1, npm 10.9.4 (`npm ci` com lockfile)
- Sem Docker, sem microfrontends, sem segredos no bundle

## Comandos

```bash
npm ci
npm start                 # dev em http://localhost:4200
npm run build:prod        # build de produção
npm test                  # Vitest (321 testes)
npm run test:coverage     # Vitest com cobertura
npm run e2e               # Playwright (Chromium desktop + mobile)
npm run lint              # ESLint
npm run format:check      # Prettier
```

O Playwright precisa do navegador instalado uma vez: `npx playwright install chromium`.

## Status — fase W02 (autenticação e admin de acesso) concluída em 11/12/2026

- Login via BFF (`/bff/login` com `returnUrl`, navegação completa ao IdP), sessão por
  cookie HttpOnly restaurada em segundo plano (sem bloquear a primeira renderização),
  logout (`POST /bff/logout` com CSRF), CSRF em memória (`GET /bff/csrf`, header
  `X-CSRF-Token` nas mutações), interceptor com `withCredentials` e tratamento de 401
  (invalida a sessão e leva a `/entrar`) e 403.
- Perfil (`/app/perfil`): dados via `GET/PATCH /api/v1/me`, permissões efetivas
  (`GET /api/v1/me/permissions`, apenas informação de UI), pedidos de
  professor/pesquisador/autor (`POST/GET /api/v1/creator-applications`).
- Painel admin (`/admin/acessos`): papéis (`GET/POST /api/v1/admin/roles`), concessões
  (`POST /api/v1/admin/grants`, revogação imediata `DELETE /api/v1/admin/grants/{id}`),
  organizações (`GET/POST /api/v1/organizations`) e fila de pedidos de criador com
  decisão (`POST /api/v1/creator-applications/{id}/decision`, sem autoaprovação na UI).
- Guards de UX (`authGuard`, `adminGuard` com as permissões reais do catálogo, como
  `role:assign`, `user:manage` e `audit:read` — `admin.access` não existe): a autorização
  real é do backend em cada requisição. Rotas: `/entrar`, `/app/perfil`, `/admin/acessos`
  (além de `/`, `/componentes`, `/app`).
- Sem token no browser, sem segredos no bundle, sem `bypassSecurityTrustHtml`. Erros de
  backend (503, 401, 403, rede) são exibidos com honestidade e com nova tentativa; nada
  é mockado como sucesso.
- Desenvolvimento: `proxy.conf.json` encaminha `/bff` e `/api` para o gateway em
  `http://localhost:8080`.
- Contratos confirmados na F01.1 (o backend — gateway G02 e Identity ID02–ID05 — foi
  implementado depois da medição de W02 e os formatos assumidos foram substituídos):
  `GET /bff/csrf` responde `{"csrfToken"}`; `GET /bff/session` responde
  `{"authenticated", "subject", "displayName", "expiresAt"?, "user": {"id", "email",
"displayName", "roles"}}`; `GET /api/v1/me/permissions` responde
  `{global, scoped}`. A validação viva de ponta a ponta com o backend real fica
  pendente de execução na máquina do João (nesta VM não há backend/Keycloak/Postgres).

## Status — fases W03–W04 (catálogo, Creator Studio e aprendizagem) concluídas em 11/12/2026

Backend E02–E05 já implementado e publicado (head `614f90f7`); a UI consome os DTOs
reais do education-service, conferidos item a item contra o código Java e a seção
"Endpoints v1 implementados (F02)" do README do serviço.

- Catálogo público (`/cursos`, `/cursos/:slug`): busca, filtros por categoria/tag/nível,
  ordenação (`createdAt|title|workloadHours`), paginação de 20, detalhe com
  módulos/aulas/blocos e CTA de matrícula (anônimo vai para o login).
- Creator Studio (`/creator`, `/creator/cursos`, `/creator/cursos/:id`), protegido pelo
  `creatorGuard` com as permissões reais (`course:create`, `creator:review`,
  `course:edit`, `course:publish`): dashboard, fila de revisão, criação com slug único
  (409), módulos/aulas/blocos ordenáveis, ciclo de vida
  DRAFT → IN_REVIEW → APPROVED → PUBLISHED → ARCHIVED (rejeição exige parecer e volta
  a DRAFT), publicação agendada em UTC, colaboradores, métricas, index-status, revisões
  com restauração e prévia privada.
- Editor com autosave (debounce de 1200 ms) e versão otimista (`expectedVersion`, 409
  mostra conflito com recarregamento). Correção encontrada na checagem de contrato: o
  PATCH repassa `categorySlug` e `prerequisiteIds` do curso carregado, porque o
  backend os substitui a cada PATCH — omiti-los apagaria a categoria e os
  pré-requisitos a cada salvamento.
- Materiais (`/materials/uploads` → URL assinada HMAC de 30 min → PUT direto no
  storage → `/materials/{id}/complete` com SHA-256 calculado no navegador): validação
  de MIME (allowlist) e tamanho (1–512 MiB) antes de qualquer HTTP; arquivo fica
  QUARANTINED e nunca é servido; download só para VALIDATED via
  `GET /materials/{id}/download` (URL de 15 min).
- Aprendizagem (`/app/meus-cursos`, `/app/estudar/:curso/:aula`): matrícula só em curso
  PUBLISHED (409 senão), progresso com PUT idempotente (concluir a última aula marca
  o curso concluído), navegação anterior/próxima, notas de até 5000 caracteres
  (só o dono) e favoritos por aula. Blocos de texto/código renderizados como texto
  (sem `innerHTML`); vídeo é link externo com `rel="noopener"`.
- Erros de backend (503, 404, 409, rede) são exibidos com honestidade e com nova
  tentativa; nada é mockado como sucesso.
- Pendências conhecidas (não são defeitos da UI): na F03 o gateway passou a rotear
  `GET /api/v1/creator/dashboard`, `GET /api/v1/creator/review-queue` e
  `GET /api/v1/me/bookmarks`, e o backend ganhou `GET /api/v1/courses/{id}/materials`
  (só VALIDATED), que o detalhe do curso passou a listar para o aluno matriculado.
  A validação viva de ponta a ponta com o backend real fica pendente de execução na
  máquina do João.

Resultados medidos em 11/12/2026 (Node 24.22.1, Angular 22.3.3):

| Verificação             | Resultado                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------- |
| `npm run build:prod`    | OK — bundle inicial 475,57 kB (113,03 kB transferidos), dentro dos budgets            |
| `npm test`              | 229 testes, 229 passaram (37 arquivos)                                                |
| `npm run test:coverage` | linhas 95,71%, statements 95,62%, funções 87,00%, branches 80,20% (meta: 85/85/85/80) |
| `npm run e2e`           | 45 passaram, 1 ignorado por design (menu móvel só existe no viewport móvel)           |
| `npm run lint`          | sem erros                                                                             |
| `npm run format:check`  | sem divergências                                                                      |
| Segredos                | nenhum segredo no código-fonte ou bundle; nenhum `bypassSecurityTrustHtml`            |

Resultados medidos em 11/12/2026 (Node 24.22.1, Angular 22.3.3):

| Verificação             | Resultado                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------- |
| `npm run build:prod`    | OK — bundle inicial 372,85 kB (95,45 kB transferidos), dentro dos budgets             |
| `npm test`              | 97 testes, 97 passaram                                                                |
| `npm run test:coverage` | linhas 97,00%, statements 97,21%, funções 89,09%, branches 86,08% (meta: 85/85/85/80) |
| `npm run e2e`           | 21 passaram, 1 ignorado por design (menu móvel só existe no viewport móvel)           |
| `npm run lint`          | sem erros                                                                             |
| `npm run format:check`  | sem divergências                                                                      |
| Segredos                | nenhum segredo no código-fonte ou bundle; nenhum `bypassSecurityTrustHtml`            |

## Status — fase W01 (fundação e UI) concluída em 11/12/2026

- Layouts público e da área do aluno, tokens de design (CSS custom properties), tema
  claro/escuro (claro, escuro ou sistema, persistido em `localStorage` apenas como
  preferência — nenhum token ou segredo), navegação responsiva e por teclado (skip link,
  foco visível, `Escape` fecha o diálogo), contraste WCAG 2.2 AA verificado em todos os
  pares de cores e CSP via meta tag (headers reais ficam a cargo do Nginx).
- Componentes base: formulário (`app-form-field`), diálogo nativo (`app-dialog`), tabela
  ordenável (`app-table`), toast (`app-toast`), skeleton (`app-skeleton`), error boundary
  (`app-error-boundary`) e alternador de tema.
- Rotas: `/` (início), `/componentes` (demonstração dos componentes), `/app` (área do
  aluno — fundação; conteúdo real chega em W04).

Resultados medidos em 11/12/2026 (Node 24.22.1, Angular 22.3.3):

| Verificação             | Resultado                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------- |
| `npm run build:prod`    | OK — bundle inicial 311,15 kB (81,92 kB transferidos), dentro dos budgets             |
| `npm test`              | 30 testes, 30 passaram                                                                |
| `npm run test:coverage` | linhas 88,08%, statements 89,69%, funções 90,32%, branches 88,68% (meta: 85/85/85/80) |
| `npm run e2e`           | 11 passaram, 1 ignorado por design (menu móvel só existe no viewport móvel)           |
| `npm run lint`          | sem erros                                                                             |
| `npm run format:check`  | sem divergências                                                                      |
| Contraste               | todos os pares de cores ≥ 4,5:1                                                       |
| Segredos                | nenhum segredo no código-fonte; nenhum `bypassSecurityTrustHtml`                      |

## Status — fase W05 (avaliações e trilhas) concluída em 11/12/2026

Backend E06–E08 já implementado e publicado (exceto o commit de docs); a UI consome
os DTOs reais do education-service, conferidos item a item contra o `openapi.yaml` e
os records Java (`AssessmentResponses`, `PathResponses`, `CertificateResponses`) —
nenhum formato foi assumido.

- Avaliações (`/creator/cursos/:courseId/avaliacoes`, `/app/avaliacoes/:quizId`,
  `/app/tentativas/:attemptId`): editor de questões com as regras de opções do backend
  (discursiva sem opções; V/F com 2 opções e uma correta; escolha única com exatamente
  uma correta; múltiplas respostas com ao menos uma correta) e edição que cria nova
  versão sem alterar tentativas antigas; criação de quiz (nota mínima, duração,
  máximo de tentativas, política de feedback), adição de questões com pontos,
  publicação (exige ao menos uma questão) e rubricas.
- Tentativa com timer sincronizado com o servidor: prazo `startedAt + durationMinutes`
  do backend e instante "agora" pelo header `Date` da resposta (com fallback ao
  relógio local); ao expirar, envia automaticamente uma única vez — `late` e nota são
  do servidor. Reenvio idempotente é do servidor.
- Feedback conforme a política, sem gabarito no cliente: a UI do aluno só exibe
  acerto/nota por questão e comentário quando o backend os devolve (FULL + GRADED) e
  a nota total só quando o backend a devolve (política diferente de NONE + GRADED);
  com correção manual pendente mostra "aguardando correção" e nenhuma nota. As opções
  da tentativa chegam com `correct: null` e nunca são usadas para calcular acerto.
- Correção docente (`/creator/quizzes/:quizId/tentativas`,
  `/creator/tentativas/:attemptId`): lista de tentativas com nota/aprovação/atraso e
  correção manual com nota 0–1 por questão, comentário por questão e geral; a
  correção registrada é exibida quando existe; tentativa em andamento não pode ser
  corrigida.
- Trilhas (`/trilhas`, `/trilhas/:id`, `/creator/trilhas`): lista, detalhe com cursos
  em ordem, pré-requisitos e progresso do aluno, entrega de projeto com URL https
  (só link externo, o servidor nunca a busca) e revisão com feedback no Creator
  Studio. Publicar exige cursos publicados (regra do servidor).
- Certificados (`/app/certificados`, `/certificados/verificar`,
  `/certificados/verificar/:code`): lista com código, download do PDF gerado no
  servidor, compartilhamento opt-in e verificação pública sem autenticação, que mostra
  o título do curso só com opt-in, identifica revogado e não vaza dados do aluno.
- Materiais validados (`GET /api/v1/courses/{id}/materials`): o detalhe do curso
  lista os materiais validados para o aluno matriculado; arquivo em quarentena nunca
  aparece.
- Rotas W05 são lazy-loaded (`loadComponent`); o bundle inicial voltou para dentro do
  budget (489,54 kB). Erros de backend (404, 409, 500, 503, rede) são exibidos com
  honestidade e com nova tentativa; nada é mockado como sucesso.
- Pendências conhecidas (não são defeitos da UI): o backend não tem `GET /creator/paths`
  (lista de trilhas próprias do criador) — a página do criador lista as trilhas
  publicadas e as criadas na sessão; não há endpoint de lista de quizzes publicados
  de um curso para o aluno — a avaliação é aberta pelo link direto do quiz. A
  validação viva de ponta a ponta com o backend real fica pendente de execução na
  máquina do João.

Resultados medidos em 11/12/2026 (Node 24.22.1, Angular 22.3.3):

| Verificação             | Resultado                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------- |
| `npm run build:prod`    | OK — bundle inicial 489,54 kB (114,56 kB transferidos), dentro dos budgets            |
| `npm test`              | 321 testes, 321 passaram (47 arquivos)                                                |
| `npm run test:coverage` | linhas 96,66%, statements 96,03%, funções 85,00%, branches 80,88% (meta: 85/85/85/80) |
| `npm run e2e`           | 65 passaram, 1 ignorado por design (menu móvel só existe no viewport móvel)           |
| `npm run lint`          | sem erros                                                                             |
| `npm run format:check`  | sem divergências                                                                      |
| Segredos                | nenhum segredo no código-fonte ou bundle; nenhum `bypassSecurityTrustHtml`            |

## Segurança

- Nenhuma credencial, chave de IA, client secret ou token em `environment.ts`, bundle,
  `localStorage`/`sessionStorage` ou logs. A sessão usa cookie HttpOnly do BFF; o token
  CSRF vive só em memória e nunca vai para `localStorage`/`sessionStorage`.
- Conteúdo de usuário nunca é inserido como HTML; não há `bypassSecurityTrustHtml`.
- CSP restritiva em `src/index.html` (meta). Em produção, os headers devem ser servidos
  pelo Nginx.

## Próxima fase

W06 — Tutor e IA de autoria (chat contextual, streaming, fontes, quotas, geração de
questões e revisão humana). Não implementada.
