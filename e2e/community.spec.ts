import { expect, test, type Page } from '@playwright/test';

const SESSION_USER = {
  authenticated: true,
  user: { id: 'user-1', email: 'joao@example.com', displayName: 'João', roles: ['STUDENT'] },
  expiresAt: '2026-12-12T15:00:00Z',
};

const POST = {
  id: 'post-1',
  authorId: 'user-2',
  authorDisplayName: 'Maria',
  content: 'Olá <script>alert(1)</script> [clique](javascript:alert(2))',
  kind: 'TEXT',
  codeLanguage: null,
  visibility: 'PUBLIC',
  status: 'PUBLISHED',
  sharedType: null,
  sharedReference: null,
  reactionCounts: { LIKE: 1 },
  myReactions: [],
  commentCount: 0,
  savedByMe: false,
  createdAt: '2026-12-12T10:00:00Z',
  updatedAt: '2026-12-12T10:00:00Z',
};

const ARTICLE = {
  id: 'article-1',
  authorId: 'user-2',
  slug: 'redes-neurais',
  title: 'Redes neurais',
  summary: 'Introdução',
  contentMarkdown: '## Intro\n\nTexto $x^2$ <img src=x onerror=alert(1)>',
  status: 'PUBLISHED',
  license: 'CC-BY-4.0',
  tags: ['ia'],
  doi: null,
  bibtex: null,
  version: 1,
  coauthors: [],
  scheduledAt: null,
  publishedAt: '2026-12-12T10:00:00Z',
  createdAt: '2026-12-12T09:00:00Z',
  updatedAt: '2026-12-12T10:00:00Z',
  seo: {
    metaTitle: 'Redes neurais',
    metaDescription: 'Introdução',
    canonicalPath: '/articles/redes-neurais',
    ogType: 'article',
  },
};

async function mockSession(page: Page, permissions: string[] = []) {
  await page.route('**/bff/session', (route) => route.fulfill({ status: 200, json: SESSION_USER }));
  await page.route('**/bff/csrf', (route) =>
    route.fulfill({ status: 200, json: { csrfToken: 'csrf-e2e' } }),
  );
  await page.route('**/api/v1/me/permissions', (route) =>
    route.fulfill({ status: 200, json: { global: permissions, scoped: [] } }),
  );
}

test('feed sem sessão redireciona para /entrar', async ({ page }) => {
  await page.goto('/app/comunidade');
  await expect(page).toHaveURL(/\/entrar\?returnUrl=/);
});

test('feed mostra post com XSS neutralizado e publica novo post', async ({ page }) => {
  await mockSession(page);
  let created = false;
  await page.route('**/api/v1/feed?*', (route) =>
    route.fulfill({
      status: 200,
      json: {
        items: created ? [{ ...POST, id: 'post-9', content: 'Meu post' }, POST] : [POST],
        nextCursor: null,
      },
    }),
  );
  await page.route('**/api/v1/posts', (route) => {
    created = true;
    return route.fulfill({ status: 201, json: { ...POST, id: 'post-9', content: 'Meu post' } });
  });
  await page.goto('/app/comunidade');
  await expect(page.getByRole('heading', { name: 'Comunidade' })).toBeVisible();
  await expect(page.getByText('Maria')).toBeVisible();
  await expect(page.locator('app-post-card script')).toHaveCount(0);
  await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0);
  await page.getByLabel(/Novo post/).fill('Meu post');
  await page.getByRole('button', { name: 'Publicar post' }).click();
  await expect(page.getByText('Meu post')).toBeVisible();
});

test('blog público lista e lê artigo com SEO e LaTeX sem XSS', async ({ page }) => {
  await page.route('**/bff/session', (route) =>
    route.fulfill({ status: 200, json: { authenticated: false, user: null, expiresAt: null } }),
  );
  await page.route('**/api/v1/articles?*', (route) =>
    route.fulfill({ status: 200, json: { items: [ARTICLE], nextCursor: null } }),
  );
  await page.route('**/api/v1/articles/redes-neurais', (route) =>
    route.fulfill({ status: 200, json: ARTICLE }),
  );
  await page.goto('/artigos');
  await expect(page.getByRole('link', { name: 'Redes neurais' })).toBeVisible();
  await page.getByRole('link', { name: 'Redes neurais' }).click();
  await expect(page).toHaveTitle(/Redes neurais/);
  await expect(page.getByText('x^2')).toBeVisible();
  await expect(page.locator('article img')).toHaveCount(0);
});

test('grupo privado responde 404 honesto para não-membro', async ({ page }) => {
  await mockSession(page);
  await page.route('**/api/v1/groups/g1', (route) =>
    route.fulfill({ status: 404, json: { title: 'Not Found', status: 404, code: 'not_found' } }),
  );
  await page.goto('/app/grupos/g1');
  await expect(page.getByRole('heading', { name: 'Grupo não encontrado' })).toBeVisible();
});

test('moderação exige content:moderate e aplica ação com motivo', async ({ page }) => {
  await mockSession(page, ['content:moderate']);
  const moderationCase = {
    id: 'case-1',
    targetType: 'POST',
    targetId: 'post-1',
    targetReference: null,
    targetAuthorId: 'user-2',
    status: 'OPEN',
    reportsCount: 1,
    reports: [{ reason: 'SPAM', details: 'link repetido', createdAt: '2026-12-12T10:00:00Z' }],
    actions: [],
    appeals: [],
    createdAt: '2026-12-12T10:00:00Z',
    updatedAt: '2026-12-12T10:00:00Z',
  };
  await page.route('**/api/v1/admin/moderation/cases?*', (route) =>
    route.fulfill({ status: 200, json: [moderationCase] }),
  );
  await page.route('**/api/v1/admin/moderation/appeals', (route) =>
    route.fulfill({ status: 200, json: [] }),
  );
  await page.route('**/api/v1/admin/moderation/cases/case-1', (route) =>
    route.fulfill({ status: 200, json: moderationCase }),
  );
  await page.route('**/api/v1/admin/moderation/cases/case-1/actions', (route) =>
    route.fulfill({ status: 200, json: { ...moderationCase, status: 'ACTIONED' } }),
  );
  await page.goto('/admin/moderacao');
  await expect(page.getByRole('heading', { name: 'Moderação de conteúdo' })).toBeVisible();
  await page.getByRole('button', { name: 'Abrir caso' }).click();
  await expect(page.getByText('link repetido')).toBeVisible();
  await page.getByLabel(/Motivo \(obrigatório/).fill('spam confirmado');
  const applyButton = page.getByRole('button', { name: 'Aplicar ação' });
  await applyButton.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText(/estado com ação/)).toBeVisible();
});

test('sem content:moderate, /admin/moderacao volta para a área do aluno', async ({ page }) => {
  await mockSession(page, []);
  await page.goto('/admin/moderacao');
  await expect(page).toHaveURL(/\/app$/);
});
