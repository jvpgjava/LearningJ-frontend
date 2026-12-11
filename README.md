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
npm test                  # Vitest (30 testes)
npm run test:coverage     # Vitest com cobertura
npm run e2e               # Playwright (Chromium desktop + mobile)
npm run lint              # ESLint
npm run format:check      # Prettier
```

O Playwright precisa do navegador instalado uma vez: `npx playwright install chromium`.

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
  `localStorage`/`sessionStorage` ou logs. Não existe backend nesta fase e nenhum
  endpoint é chamado.
- Conteúdo de usuário nunca é inserido como HTML; não há `bypassSecurityTrustHtml`.
- CSP restritiva em `src/index.html` (meta). Em produção, os headers devem ser servidos
  pelo Nginx.

## Próxima fase

W02 — Autenticação e admin de acesso (landing, login BFF, sessão/logout, perfil, painel
admin de roles). Não implementada.
