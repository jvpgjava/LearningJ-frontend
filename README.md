<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/learningj-logo-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/learningj-logo.svg">
    <img src="docs/learningj-logo.svg" width="420" alt="LearningJ — Plataforma educacional aberta">
  </picture>
</p>

<p align="center"><strong>Aprendizado aberto, trilhas guiadas e certificados verificáveis — sem paywall para quem quer aprender e ensinar.</strong></p>

<p align="center">
  <a href="https://github.com/jvpgjava/LearningJ-backend"><img src="https://img.shields.io/badge/Backend-LearningJ--backend-0A1F3D?style=flat-square&logo=github&logoColor=white&labelColor=FF6B00" alt="Repositório do backend"></a>
  <a href="https://github.com/jvpgjava/LerningJ-app"><img src="https://img.shields.io/badge/Mobile-LerningJ--app-0A1F3D?style=flat-square&logo=github&logoColor=white&labelColor=FF6B00" alt="Repositório do aplicativo mobile"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Angular-22.3.3-0A1F3D?style=flat-square&logo=angular&logoColor=white&labelColor=FF6B00" alt="Angular 22.3.3">
  <img src="https://img.shields.io/badge/TypeScript-6.0-0A1F3D?style=flat-square&logo=typescript&logoColor=white&labelColor=FF6B00" alt="TypeScript 6.0">
  <img src="https://img.shields.io/badge/RxJS-7.8-0A1F3D?style=flat-square&logo=reactivex&logoColor=white&labelColor=FF6B00" alt="RxJS 7.8">
  <img src="https://img.shields.io/badge/Vitest-5-0A1F3D?style=flat-square&logo=vitest&logoColor=white&labelColor=FF6B00" alt="Vitest 5">
  <img src="https://img.shields.io/badge/Playwright-1.66-0A1F3D?style=flat-square&logo=playwright&logoColor=white&labelColor=FF6B00" alt="Playwright 1.66">
</p>

## Sobre o Projeto

Este repositório é a **experiência web do LearningJ**, a plataforma educacional aberta
em que cursos, materiais, avaliações, trilhas e certificados vivem sem paywall. É aqui
que o aluno descobre o que estudar, o criador publica o que sabe e a administração
cuida de quem pode fazer o quê — tudo sobre os contratos reais do backend, sem dado
mockado fingindo ser sucesso.

Até a fase **W10** (concluída em 12/12/2026, junto da F08 do backend), a web já entrega
catálogo público, estudo com progresso e notas, avaliações com timer do servidor,
trilhas com projetos, certificados com verificação pública, Creator Studio completo,
painel de administração de acessos, o tutor contextual de IA com streaming, fontes
citadas e quotas, a autoria com IA (geração com revisão humana e importação como
rascunho), a Code Arena de desafios de programação e a camada social: feed por
cursor, perfis públicos, blog com revisão editorial, grupos de estudo com fórum
e moderação humana (`/app/comunidade`, `/artigos`, `/app/grupos`, `/admin/moderacao`),
notificações com preferências e digest, gamificação com XP/medalhas/metas e ranking
somente opt-in, e temas pelo contrato comum do backend com editor admin de tokens
tipados (`/app/notificacoes`, `/app/gamificacao`, `/app/aparencia`, `/admin/temas`).
A execução de código segue
desativada até o runner isolado passar no gate R04 — a UI mostra isso honestamente
e desabilita submissões enquanto a flag estiver desligada. A especificação detalhada do componente, com
checklists por fase e status comprovado, está em
[apps/web/README.md](apps/web/README.md).

Em 12/12/2026 a web ganhou o polimento visual com a identidade da JJNex: tema
escuro azul-marinho com azul claro/ciano e branco como padrão (tema claro e
preferência salva continuam respeitados), tokens tipados centralizados como
fallback local do contrato de temas, header do aluno sem quebra com
menu "Mais", cards em catálogo/blog/Code Arena/trilhas, datas em pt-BR e textos
atualizados para o estado atual da plataforma. Na W09 o tema ativo passou a vir do
backend (`GET /themes/active`): os tokens são validados no cliente (hex, enums de
allowlist, faixas, contraste WCAG, assets só por id interno — nunca CSS/JS/HTML/URL)
e aplicados como custom properties individuais, com a identidade JJNex local como
fallback quando o tema está inválido ou indisponível.

### Como o LearningJ ajuda no dia a dia

- **Descobrir sem conta, estudar com conta:** o catálogo (`/cursos`) é público, com
  busca, filtros por categoria/tag/nível, ordenação e detalhe com módulos e aulas;
  a matrícula em curso publicado acontece depois do login, sem barreira de pagamento.
- **Retomar de onde parou:** progresso por aula com salvamento idempotente, navegação
  anterior/próxima, notas pessoais de até 5.000 caracteres e favoritos por aula em
  `/app/meus-cursos` e `/app/estudar/:curso/:aula`.
- **Ser avaliado com justiça:** quizzes com prazo calculado pelo servidor (envio
  automático ao expirar), feedback conforme a política do curso e nenhum gabarito no
  cliente antes da hora — a nota que a tela mostra é sempre a que o backend devolveu.
- **Seguir um caminho, não só um curso:** trilhas (`/trilhas`) ordenam cursos,
  mostram pré-requisitos e progresso, e aceitam entrega de projeto por URL externa
  com revisão e feedback do criador.
- **Provar o que aprendeu:** certificados em `/app/certificados` com PDF gerado no
  servidor, compartilhamento opt-in e verificação pública em
  `/certificados/verificar`, sem expor dados do aluno.
- **Ensinar sem pedir licença a uma plataforma fechada:** o Creator Studio
  (`/creator`) cobre criação e edição de cursos com autosave, módulos/aulas/blocos
  ordenáveis, materiais com quarentena, avaliações, rubricas, correção docente,
  colaboradores, revisão e publicação — com pedido de professor/pesquisador/autor
  feito pelo próprio perfil.
- **Administrar acessos com rastro:** papéis, concessões com revogação imediata,
  organizações e fila de pedidos de criador em `/admin/acessos`, sempre com as
  permissões reais do catálogo do backend.

## Arquitetura e Detalhes Técnicos

Uma única aplicação Angular, sem microfrontends e sem Docker. Cada área é uma feature
com páginas, componentes e acesso a dados próprios; o detalhamento e os checklists
ficam em [apps/web/README.md](apps/web/README.md).

Em 12/12/2026 a web ganhou o polimento visual com a identidade da JJNex: tema
escuro azul-marinho com azul claro/ciano e branco como padrão (tema claro e
preferência salva continuam respeitados), tokens tipados centralizados como
fallback local do contrato de temas, header do aluno sem quebra com
menu "Mais", cards em catálogo/blog/Code Arena/trilhas, datas em pt-BR e textos
atualizados para o estado atual da plataforma. Na W09 o tema ativo passou a vir do
backend (`GET /themes/active`): os tokens são validados no cliente (hex, enums de
allowlist, faixas, contraste WCAG, assets só por id interno — nunca CSS/JS/HTML/URL)
e aplicados como custom properties individuais, com a identidade JJNex local como
fallback quando o tema está inválido ou indisponível.

| Área                        | Rotas principais                                        | Responsabilidade                                                                                                                                                                                                                                                                                    |
| --------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fundação e UI               | `/`, `/componentes`                                     | Layouts público e do aluno, tokens de design, tema claro/escuro/sistema, componentes base acessíveis (formulário, diálogo, tabela, toast, skeleton, error boundary).                                                                                                                                |
| Autenticação e sessão (BFF) | `/entrar`, `/app/perfil`                                | Login via BFF com `returnUrl`, sessão por cookie HttpOnly restaurada em segundo plano, CSRF em memória, perfil, permissões efetivas e pedidos de criador.                                                                                                                                           |
| Catálogo                    | `/cursos`, `/cursos/:slug`                              | Busca, filtros, ordenação, paginação e detalhe com módulos/aulas/blocos e materiais validados para o aluno matriculado.                                                                                                                                                                             |
| Aprendizagem                | `/app/meus-cursos`, `/app/estudar/:curso/:aula`         | Matrícula, progresso idempotente, notas, favoritos e retomada do estudo.                                                                                                                                                                                                                            |
| Avaliações                  | `/app/avaliacoes/:quizId`, `/app/tentativas/:attemptId` | Tentativa com timer sincronizado com o servidor, envio automático ao expirar e feedback conforme a política, sem gabarito no cliente.                                                                                                                                                               |
| Trilhas e projetos          | `/trilhas`, `/trilhas/:id`                              | Cursos em ordem, pré-requisitos, progresso e entrega de projeto com revisão.                                                                                                                                                                                                                        |
| Certificados                | `/app/certificados`, `/certificados/verificar`          | Lista, download do PDF do servidor, opt-in de compartilhamento e verificação pública.                                                                                                                                                                                                               |
| Creator Studio              | `/creator`, `/creator/cursos/:id`                       | Autoria com autosave e versão otimista, materiais com upload assinado e quarentena, questões/quizzes, correção docente, trilhas, revisão e publicação.                                                                                                                                              |
| Administração de acessos    | `/admin/acessos`                                        | Papéis, concessões e revogação, organizações e decisão sobre pedidos de criador.                                                                                                                                                                                                                    |
| Tutor e IA                  | `/app/tutor/:courseId`, `/admin/ia`                     | Chat contextual do curso/aula com streaming SSE e botão parar, fontes citadas (com estado revogado), histórico por cursor, quota do dia, index-status/reindex de materiais no Creator Studio e políticas de quota (`ai:manage`).                                                                    |
| Autoria com IA              | `/creator/ia`                                           | Geração estruturada (questões, aula, flashcards, resumo, plano, desafio) com revisão humana e importação como rascunho (`ai:generate`); fallback offline rotulado, gabarito só ao dono, nada publicado automaticamente.                                                                             |
| Notificações                | `/app/notificacoes`                                     | Central por cursor com filtro de não lidas, badge no header, marcar lida/todas e preferências (categorias, e-mail, digest, fuso IANA; sistema/moderação sempre ativas no app).                                                                                                                      |
| Gamificação                 | `/app/gamificacao`                                      | XP/nível, sequência sem punir pausa, medalhas, metas CRUD, ranking e compartilhamento somente opt-in.                                                                                                                                                                                               |
| Aparência e temas           | `/app/aparencia`, `/admin/temas`                        | Tema ativo validado do contrato comum, preferência de modo/sazonal/movimento reduzido e editor admin de tokens tipados claro+escuro com preview local e do servidor (contraste), versões, publish/rollback (`theme:publish`), agenda UTC e import/export JSON com rejeição de campos desconhecidos. |
| Code Arena                  | `/app/desafios`, `/creator/desafios`                    | Desafios publicados com exemplos/testes públicos, editor acessível, dicas progressivas e de IA, histórico de submissões; gestão com testes ocultos/solução só para `challenge:manage`. Execução desativada (gate R04) desabilita submissão com explicação.                                          |

### Angular standalone, Signals e rotas lazy

Componentes standalone com TypeScript estrito, Signals para estado de interface e
RxJS para fluxos assíncronos. Todas as páginas exceto a home e os layouts são
lazy-loaded com `loadComponent` (44 rotas lazy na W10). Na W10 as 11 páginas que
ainda eram eager (login, catálogo, detalhe, perfil, estudo, creator, admin de
acessos, componentes) viraram lazy e o bundle inicial caiu de 504,13 kB
(121,31 kB transferidos) para **354,94 kB (93,20 kB transferidos)**; o budget foi
apertado para aviso em 400 kB e erro em 500 kB para travar o ganho. Análise de
bundle: `npm run analyze` (gera `dist/frontend/browser-stats.json`).

### Sessão BFF: nenhum token no JavaScript

A sessão vive em cookie **HttpOnly** emitido pelo gateway (BFF same-origin): o browser
nunca guarda token de acesso em `localStorage`, `sessionStorage` ou memória de página.
O token CSRF vem de `GET /bff/csrf` (`{"csrfToken"}`), fica só em memória e acompanha
as mutações no header `X-CSRF-Token`; o logout é `POST /bff/logout` com CSRF e revoga
a sessão no servidor. `GET /bff/session` devolve o usuário com `roles`, e
`GET /api/v1/me/permissions` responde `{global, scoped}` — contratos confirmados na
fase F01.1 contra o backend real.

### Guards são UX; a autorização é do backend

`authGuard`, `creatorGuard` e `adminGuard` usam as permissões reais do catálogo —
`course:create`, `creator:review`, `course:edit`, `course:publish` para o Creator
Studio; `role:assign`, `user:manage`, `audit:read` para o admin (a permissão
`admin.access` não existe) — apenas para decidir o que a interface mostra e para onde
navega. Cada requisição continua autorizada pelo backend; esconder um botão nunca é a
defesa.

### Erros honestos, conteúdo seguro

Erros do backend seguem **RFC 9457 Problem Details** e são exibidos com mensagem
legível e nova tentativa — 401 invalida a sessão e leva a `/entrar`, 403/404/409/503 e
falhas de rede aparecem como são, sem sucesso simulado. Conteúdo de usuário nunca é
inserido como HTML (não há `bypassSecurityTrustHtml` no código), blocos de texto e
código são renderizados como texto, vídeo e portfólio são links externos com
`rel="noopener"` e uma CSP restritiva vai em `src/index.html` (em produção, os headers
reais são do Nginx). Nenhum segredo entra no bundle.

### Acessibilidade e tema

Tema escuro JJNex (azul-marinho, ciano e branco) como padrão, com tema claro ou do sistema por preferência salva (persistida só como preferência), navegação por
teclado com skip link e foco visível, `Escape` fecha diálogos, layout responsivo e
contraste WCAG 2.2 AA verificado em todos os pares de cores dos tokens.

### Testes

Vitest 5 para unitários com cobertura (meta 85% linhas/statements/funções, 80%
branches) e Playwright 1.66 (Chromium desktop e mobile) para E2E. Na medição do
W10 (12/12/2026): **443 testes unitários** passando, cobertura de linhas de
**86,06%** (meta atingida), statements de 83,60%, funções de 69,70% e branches de
71,52% (estas três ainda abaixo das metas — registradas sem maquiagem) e **129
testes E2E** passando (1 ignorado por design, pois o menu móvel só existe no
viewport móvel), incluindo axe (WCAG 2.1 A/AA, zero violações) nas rotas
principais e jornadas encadeadas de aluno, criador e admin, além de lint limpo.

### Qualidade e release (W10)

- **Acessibilidade:** `@axe-core/playwright` roda em `e2e/a11y.spec.ts` sobre
  home, login, catálogo, componentes, meus cursos, Creator Studio e painel de
  acessos — zero violações WCAG A/AA na medição de 12/12/2026 (desktop e mobile).
- **SCA/segredos:** `npm run audit` (`npm audit --audit-level=high`) é gate no
  Jenkins; na VM de desenvolvimento o endpoint de auditoria do registry respondeu
  403 por policy, então o resultado real depende do ambiente do João/Jenkins.
  Grep de segredos em `src`/`e2e`: nenhum achado; `localStorage` guarda só a
  preferência de tema. Dependências: ESLint atualizado para 10.17.0; TypeScript 7
  ficou de fora (major fora da matriz do Angular 22).
- **Pipeline:** `Jenkinsfile` na raiz (checkout, `npm ci`, lint/formato,
  unitários+cobertura, SCA+secret scan, build com budgets, E2E+axe, artefatos).
  Deploy está comentado com TODO explícitos — não há host/domínio provisionado.
- **Cache público (Nginx, quando houver host):** assets com hash são imutáveis;
  `index.html` nunca é cacheado; API/BFF nunca passam por cache público.

```nginx
location / {
    try_files $uri $uri/ /index.html;
    add_header Cache-Control "no-cache";
}
location ~* \.(js|css|woff2?|svg|png|jpg|webp)$ {
    add_header Cache-Control "public, max-age=31536000, immutable";
}
location ~ ^/(api|bff)/ {
    add_header Cache-Control "no-store";
    proxy_pass http://127.0.0.1:8080; # TODO(João): gateway real
}
```

- **SSR — decisão registrada:** não implementado. Não há base de SSR no projeto e
  criá-la do zero (servidor Node, hydration, cache de páginas públicas sem vazar
  dado privado) tem custo/risco que não se paga sem domínio e tráfego reais; o
  catálogo/blog seguem SPA com SEO no cliente. Reavaliar quando houver deploy.
- **Checklist de release web:** ✅ build de produção dentro do budget, testes
  unitários/E2E/axe verdes, lint/formato limpos, sem segredos no bundle, pipeline
  revisável. ⏳ depende do João: domínio + TLS + host/Nginx, Jenkins provisionado,
  `npm audit` em rede sem policy, validação viva ponta a ponta contra o backend
  real e decisão de SSR pós-deploy. **Não é "pronto para produção" até a
  validação viva.**

## Perfis de Acesso

Os perfis abaixo refletem as permissões reais que a interface consulta; a concessão é
feita pelo backend (Identity) e pode ser revogada a qualquer momento no painel admin.

| Perfil                                             | O que faz na web                                                                                                                                             | Base real                                                                              |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Visitante                                          | Navega na página inicial e no catálogo público, vê o detalhe dos cursos e verifica certificados públicos.                                                    | Rotas públicas, sem sessão.                                                            |
| Estudante                                          | Matricula-se, estuda com progresso/notas/favoritos, faz avaliações, segue trilhas, entrega projetos e baixa certificados.                                    | Sessão BFF autenticada (`authGuard`).                                                  |
| Criador (professor, pesquisador ou autor aprovado) | Cria e edita cursos, materiais, questões e trilhas; corrige tentativas; envia para revisão e publica. Colaboradores atuam por concessão com escopo no curso. | Pedido via `/app/perfil`; permissões `course:create`, `course:edit`, `course:publish`. |
| Revisor de conteúdo                                | Avalia a fila de revisão do Creator Studio e decide sobre cursos em revisão (rejeição exige parecer).                                                        | Permissão `creator:review`.                                                            |
| Administrador de acessos                           | Gerencia papéis, concessões e organizações e decide pedidos de criador, sem autoaprovação.                                                                   | Permissões `role:assign`, `user:manage`, `audit:read` (`adminGuard`).                  |

## Roadmap e status

| Fase | Escopo                                                                                                                                 | Status                                                                                                                                                                             |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W01  | Fundação e UI: layouts, tokens, tema, componentes base                                                                                 | ✅ Concluída em 11/12/2026                                                                                                                                                         |
| W02  | Autenticação BFF, perfil, pedidos de criador, admin de acessos                                                                         | ✅ Concluída em 11/12/2026 (contratos confirmados na F01.1)                                                                                                                        |
| W03  | Catálogo público e Creator Studio                                                                                                      | ✅ Concluída em 11/12/2026                                                                                                                                                         |
| W04  | Aprendizagem: matrícula, progresso, notas, favoritos                                                                                   | ✅ Concluída em 11/12/2026                                                                                                                                                         |
| W05  | Avaliações, trilhas, projetos e certificados                                                                                           | ✅ Concluída em 11/12/2026                                                                                                                                                         |
| W06  | Tutor contextual (streaming, fontes, quotas, index-status/reindex, políticas de IA)                                                    | ✅ Concluída em 12/12/2026                                                                                                                                                         |
| W07  | Code Arena + autoria com IA (geração/revisão/importação, desafios, dicas, gestão)                                                      | ✅ Concluída em 12/12/2026 — execução desativada até o gate R04; Monaco adiado (editor acessível)                                                                                  |
| W08  | Social/blog: feed, perfis, artigos com revisão editorial, grupos/fórum, moderação                                                      | ✅ Concluída em 12/12/2026 — sem SSR (SEO no cliente), LaTeX como texto seguro, sem imagens em post nem mensagens privadas (não existem no backend)                                |
| W09  | Temas/notificações/gamificação: tema ativo validado, editor admin de tokens, central de notificações, XP/medalhas/metas/ranking opt-in | ✅ Concluída em 12/12/2026 — validação viva com backend real pendente                                                                                                              |
| W10  | Qualidade e release: bundle/budgets, axe, jornadas E2E, SCA/secret scan, cache, Jenkinsfile                                            | ✅ Concluída em 12/12/2026 — bundle inicial 354,94 kB; cobertura de linhas 86,06% (funções/branches abaixo da meta); sem SSR (decisão registrada); deploy/validação viva pendentes |

Pendências conhecidas, registradas com honestidade: as rotas do gateway da F05
(`creator/challenges`, `creator/ai-drafts`, `ai/generations`, `ai/code-arena`)
aguardavam publicação — até lá podem responder 404 em runtime real, e a UI exibe
isso sem simular sucesso. O editor da arena é um textarea acessível, não Monaco
(adiado pelo peso da dependência). O backend ainda não tem
`GET /creator/paths` (a página do criador lista trilhas publicadas e as criadas na
sessão) nem lista de quizzes publicados de um curso para o aluno (a avaliação abre
pelo link direto do quiz). E o ponto mais importante: a **validação viva de ponta a
ponta** — login, catálogo e estudo contra gateway, Keycloak, Redis e PostgreSQL reais
— ainda precisa ser executada na máquina do João; os contratos foram conferidos item
a item contra o código do backend, mas esse fluxo completo ainda não rodou de verdade.

---

## Início Rápido (Desenvolvimento Local)

Pré-requisitos: Node 24 e npm 10 (o `package.json` fixa `npm@10.9.4` como gerenciador;
a medição de W05 usou Node 24.22.1). Sem Docker.

```bash
npm ci                    # instala exatamente o lockfile
npm start                 # dev em http://localhost:4200
```

O `proxy.conf.json` encaminha `/bff` e `/api` para o gateway em
`http://localhost:8080`. **Login, catálogo e demais dados reais dependem do backend
rodando** (gateway, Keycloak, Redis e PostgreSQL — ver o
[repositório do backend](https://github.com/jvpgjava/LearningJ-backend)); sem ele, a
interface abre, mas as telas mostram os erros de conexão como eles são.

```bash
npm test                  # Vitest (443 testes)
npm run test:coverage     # Vitest com cobertura
npm run e2e               # Playwright (Chromium desktop + mobile)
npm run lint              # ESLint
npm run format:check      # Prettier
npm run build:prod        # build de produção
npm run analyze           # build + stats de bundle
npm run audit             # SCA (npm audit, gate alto)
```

O Playwright precisa do navegador instalado uma vez: `npx playwright install chromium`.
