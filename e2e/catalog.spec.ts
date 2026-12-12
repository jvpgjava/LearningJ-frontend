import { expect, test } from '@playwright/test';

const COURSE = {
  id: 'course-1',
  slug: 'angular-do-zero',
  title: 'Angular do zero',
  description: 'Aprenda Angular.',
  level: 'BEGINNER',
  workloadHours: 20,
  coverUrl: null,
  ownerId: 'user-1',
  status: 'PUBLISHED',
  version: 3,
};

const DETAIL = {
  ...COURSE,
  categorySlug: 'programacao',
  objectives: ['Criar componentes'],
  prerequisites: [],
  tags: [{ id: 'tag-1', slug: 'angular', name: 'Angular' }],
  modules: [
    {
      id: 'mod-1',
      title: 'Introdução',
      position: 0,
      version: 1,
      lessons: [
        {
          id: 'les-1',
          title: 'Boas-vindas',
          position: 0,
          kind: 'TEXT',
          version: 1,
          blocks: [{ id: 'blk-1', kind: 'TEXT', content: 'Olá.', position: 0 }],
        },
      ],
    },
  ],
  scheduledAt: null,
};

async function mockFilters(page: import('@playwright/test').Page) {
  await page.route('**/api/v1/categories', (route) => route.fulfill({ status: 200, json: [] }));
  await page.route('**/api/v1/tags', (route) => route.fulfill({ status: 200, json: [] }));
}

test('catálogo lista cursos publicados', async ({ page }) => {
  await mockFilters(page);
  await page.route('**/api/v1/courses*', (route) =>
    route.fulfill({
      status: 200,
      json: { items: [COURSE], total: 1, page: 0, size: 20 },
    }),
  );
  await page.goto('/cursos');
  await expect(page.getByRole('heading', { name: 'Cursos' })).toBeVisible();
  await expect(page.getByText('Angular do zero')).toBeVisible();
  await expect(page.getByText('1 curso publicado.')).toBeVisible();
  await expect(page.getByRole('link', { name: /Angular do zero/ })).toBeVisible();
});

test('catálogo mostra indisponibilidade honesta quando a API falha', async ({ page }) => {
  await mockFilters(page);
  await page.route('**/api/v1/courses*', (route) =>
    route.fulfill({
      status: 503,
      json: { title: 'Serviço indisponível', status: 503, detail: 'Catálogo indisponível.' },
    }),
  );
  await page.goto('/cursos');
  await expect(page.getByRole('heading', { name: 'Cursos' })).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('Catálogo indisponível.');
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
});

test('detalhe do curso mostra conteúdo e CTA de login para anônimo', async ({ page }) => {
  await page.route('**/api/v1/categories', (route) =>
    route.fulfill({
      status: 200,
      json: [{ id: 'cat-1', slug: 'programacao', name: 'Programação' }],
    }),
  );
  await page.route('**/api/v1/courses/angular-do-zero', (route) =>
    route.fulfill({ status: 200, json: DETAIL }),
  );
  await page.goto('/cursos/angular-do-zero');
  await expect(page.getByRole('heading', { name: 'Angular do zero' })).toBeVisible();
  await expect(page.getByText('Criar componentes')).toBeVisible();
  await expect(page.getByText('Boas-vindas')).toBeVisible();
  await expect(page.getByText('Categoria: Programação')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Entrar para se matricular' })).toBeVisible();
});

test('detalhe do curso mostra erro honesto quando não existe', async ({ page }) => {
  await page.route('**/api/v1/courses/angular-do-zero', (route) =>
    route.fulfill({
      status: 404,
      json: { title: 'Não encontrado', status: 404, detail: 'Curso não encontrado.' },
    }),
  );
  await page.goto('/cursos/angular-do-zero');
  await expect(page.getByRole('alert')).toContainText('Curso não encontrado.');
});
