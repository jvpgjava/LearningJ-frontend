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
npm test                  # Vitest (97 testes)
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
- Guards de UX (`authGuard`, `adminGuard` com a permissão `admin.access`): a autorização
  real é do backend em cada requisição. Rotas: `/entrar`, `/app/perfil`, `/admin/acessos`
  (além de `/`, `/componentes`, `/app`).
- Sem token no browser, sem segredos no bundle, sem `bypassSecurityTrustHtml`. Erros de
  backend (503, 401, 403, rede) são exibidos com honestidade e com nova tentativa; nada
  é mockado como sucesso.
- Desenvolvimento: `proxy.conf.json` encaminha `/bff` e `/api` para o gateway em
  `http://localhost:8080`.
- Pendente de backend: gateway G02 e Identity ID02–ID05 ainda não implementados. O fluxo
  completo (login real, sessão, perfil, admin) só pode ser validado de ponta a ponta
  quando o backend existir. Formatos assumidos e a confirmar: `GET /bff/csrf` responde
  `{ "token": "..." }`; `GET /bff/session` responde
  `{ "authenticated": true, "user": { "id", "email", "displayName", "roles" } }`;
  `GET /api/v1/me/permissions` responde `{ "permissions": [...] }` (ou lista); a
  permissão de UX do painel é `admin.access`. Não há listagem de grants no contrato.

Resultados medidos em 11/12/2026 (Node 24.22.1, Angular 22.3.3):

| Verificação             | Resultado                                                                              |
| ----------------------- | -------------------------------------------------------------------------------------- |
| `npm run build:prod`    | OK — bundle inicial 372,85 kB (95,45 kB transferidos), dentro dos budgets              |
| `npm test`              | 97 testes, 97 passaram                                                                 |
| `npm run test:coverage` | linhas 97,00%, statements 97,21%, funções 89,09%, branches 86,08% (meta: 85/85/85/80)  |
| `npm run e2e`           | 21 passaram, 1 ignorado por design (menu móvel só existe no viewport móvel)            |
| `npm run lint`          | sem erros                                                                              |
| `npm run format:check`  | sem divergências                                                                       |
| Segredos                | nenhum segredo no código-fonte ou bundle; nenhum `bypassSecurityTrustHtml`             |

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

## Segurança

- Nenhuma credencial, chave de IA, client secret ou token em `environment.ts`, bundle,
  `localStorage`/`sessionStorage` ou logs. A sessão usa cookie HttpOnly do BFF; o token
  CSRF vive só em memória e nunca vai para `localStorage`/`sessionStorage`.
- Conteúdo de usuário nunca é inserido como HTML; não há `bypassSecurityTrustHtml`.
- CSP restritiva em `src/index.html` (meta). Em produção, os headers devem ser servidos
  pelo Nginx.

## Próxima fase

W03 — Catálogo e Creator Studio (`/cursos`, `/cursos/:slug`, `/creator/cursos`). Não
implementada.
