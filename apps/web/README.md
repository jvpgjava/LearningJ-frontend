# Web — Angular 22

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
- [x] **W02 — Autenticação e admin de acesso:** landing, login BFF, sessão/logout, perfil, pedidos de professor/pesquisador/autor, painel admin de roles/grants/organizações, revogação, guards de UX, CSRF. Rotas `/entrar`, `/app/perfil`, `/admin/acessos`. Aceite: refresh e logout funcionam; sem token no browser; 401/403 tratados; admin protegido também por backend. Concluída em 11/12/2026 — ver "Status comprovado — W02" ao final deste README. Dependências de backend: o gateway (G02) e o Identity (ID02–ID05) ainda não estão implementados; a UI consome os contratos reais e exibe indisponibilidade com honestidade quando o backend não responde. Detalhes do contrato assumidos e pendentes de confirmação no backend: `GET /bff/csrf` responde `{ "token": "..." }` com header `X-CSRF-Token`; `GET /bff/session` responde `{ "authenticated": true, "user": { "id", "email", "displayName", "roles" } }`; `GET /api/v1/me/permissions` responde `{ "permissions": [...] }` (ou lista); permissão de UX do painel admin é `admin.access` (o nome exato depende do ID03). Não há listagem de grants no contrato — a revogação usa o ID da concessão.
- [ ] **W03 — Catálogo e Creator Studio:** `/cursos`, `/cursos/:slug`, `/creator/cursos`, editor de curso/módulos/aulas, drag and drop acessível, revisão, colaboradores, autosave com conflito, upload progresso/status/quarentena, prévia privada. Aceite: fluxo completo real, validações, erros recuperáveis e bloqueio de publicação sem permissão.
- [ ] **W04 — Aprendizagem:** `/app`, `/app/meus-cursos`, `/app/estudar/:curso/:aula`, player, transcrição, materiais, navegação, notas, favoritos, progresso e retomar. Aceite: estado persistido, download autorizado, idempotência e layout mobile.
- [ ] **W05 — Avaliações e trilhas:** editor de questões/quiz, tentativa com timer sincronizado com servidor, feedback conforme política, correção docente, trilhas, projetos, certificados e validação pública. Aceite: gabarito não presente no cliente antes da hora; tentativas e estados de erro testados.
- [ ] **W06 — Tutor e IA de autoria:** chat contextual, streaming, botão parar, fontes clicáveis autorizadas, histórico, quotas, index-status e reindex, geração de questões/flashcards/rascunhos, revisão humana. Aceite: stream cancelado libera recursos, fontes inválidas não renderizadas, conteúdo do modelo sanitizado, 429 e indisponibilidade tratadas.
- [ ] **W07 — Code Arena:** Monaco lazy-loaded, acessibilidade e fallback mobile, editor, linguagens, exemplos, testes públicos, histórico, submissões async e dicas IA; não incluir casos ocultos no JS. Aceite: feature flag desativada sem runner validado; UI não executa código não confiável no host/backend; resultados corretos e falhas exibidos.
- [ ] **W08 — Social/blog:** feed cursor, seguir, comentar, reação, bloquear, denúncias, grupos/fórum, artigos Markdown/LaTeX, revisão, SEO/SSR público; mensagens só conforme política de segurança. Aceite: XSS persistido/refletido testado, conteúdo privado não cacheado/SSR público.
- [ ] **W09 — Temas e notificações:** editor admin de tokens tipados com preview, JSON import/export, agendamento, rollback, preferências, gamificação e notificações. Aceite: tokens inválidos/fonte/URL não autorizada rejeitados, tema ativo via contrato comum, respeitar contraste e reduced motion.
- [ ] **W10 — Qualidade e release:** performance, budgets, bundle analyzer, acessibilidade axe/Playwright, E2E jornadas aluno/criador/admin, SCA/secret scan, cache público e SSR quando habilitado; pipeline Jenkins. Aceite: metas do README raiz, build produção e testes reais.

## Testes e comandos planejados

`npm ci`, `npm run lint`, `ng test --watch=false --coverage` (confirmar flags e builder da CLI 22), `npm run e2e`, `ng build --configuration production`. Configurar scripts equivalentes no package.json e cobertura 85% lines/statements/functions, 80% branches. Vitest/TestBed para componentes, services, guards, interceptors, pipes e sinais; HttpTestingController para HTTP, fixtures de contrato, timers falsos para UX, testes de erro e acessibilidade. Playwright em homologação para fluxos reais e sessões de roles distintas. Testar SSR sem dados privados no HTML/cache, mobile viewport e cancelamento de SSE. Não utilizar Karma/Jasmine como runner padrão. As fases W01 e W02 estão implementadas; as demais fases não estão.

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
