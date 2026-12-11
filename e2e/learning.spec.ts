import { expect, test, type Page } from '@playwright/test';

const SESSION_USER = {
  authenticated: true,
  user: { id: 'user-1', email: 'joao@example.com', displayName: 'João', roles: ['STUDENT'] },
  expiresAt: '2026-12-11T15:00:00Z',
};

const DETAIL = {
  id: 'course-1',
  slug: 'angular-do-zero',
  title: 'Angular do zero',
  description: 'Aprenda Angular.',
  level: 'BEGINNER',
  workloadHours: 20,
  coverUrl: null,
  categorySlug: 'programacao',
  ownerId: 'user-1',
  status: 'PUBLISHED',
  version: 3,
  objectives: [],
  prerequisites: [],
  tags: [],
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
          blocks: [
            { id: 'blk-1', kind: 'TEXT', content: 'Bem-vindo ao curso.', position: 0 },
            { id: 'blk-2', kind: 'CODE', content: 'console.log("oi");', position: 1 },
          ],
        },
        {
          id: 'les-2',
          title: 'Primeiro componente',
          position: 1,
          kind: 'TEXT',
          version: 1,
          blocks: [{ id: 'blk-3', kind: 'TEXT', content: 'Vamos criar.', position: 0 }],
        },
      ],
    },
  ],
  scheduledAt: null,
};

const ENROLLMENT = {
  userId: 'user-1',
  courseId: 'course-1',
  courseSlug: 'angular-do-zero',
  courseTitle: 'Angular do zero',
  status: 'ACTIVE',
  enrolledAt: '2026-12-11T00:00:00Z',
  completedAt: null,
  progressPercent: 25,
  lastLessonId: 'les-1',
};

async function mockSession(page: Page, permissions: string[] = []) {
  await page.route('**/bff/session', (route) =>
    route.fulfill({ status: 200, json: SESSION_USER }),
  );
  await page.route('**/api/v1/me/permissions', (route) =>
    route.fulfill({ status: 200, json: { global: permissions, scoped: [] } }),
  );
}

test('meus cursos sem sessão redireciona para /entrar', async ({ page }) => {
  await page.goto('/app/meus-cursos');
  await expect(page).toHaveURL(/\/entrar\?returnUrl=/);
});

test('creator studio sem sessão redireciona para /entrar', async ({ page }) => {
  await page.goto('/creator');
  await expect(page).toHaveURL(/\/entrar\?returnUrl=/);
});

test('estudar sem sessão redireciona para /entrar', async ({ page }) => {
  await page.goto('/app/estudar/angular-do-zero/les-1');
  await expect(page).toHaveURL(/\/entrar\?returnUrl=/);
});

test('meus cursos lista matrículas com progresso e retomada', async ({ page }) => {
  await mockSession(page);
  await page.route('**/api/v1/me/enrollments', (route) =>
    route.fulfill({ status: 200, json: [ENROLLMENT] }),
  );
  await page.goto('/app/meus-cursos');
  await expect(page.getByRole('heading', { name: 'Meus cursos' })).toBeVisible();
  await expect(page.getByText('Angular do zero')).toBeVisible();
  await expect(page.getByText('25%')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Continuar' })).toBeVisible();
});

test('meus cursos mostra indisponibilidade honesta quando a API falha', async ({ page }) => {
  await mockSession(page);
  await page.route('**/api/v1/me/enrollments', (route) =>
    route.fulfill({
      status: 503,
      json: { title: 'Serviço indisponível', status: 503, detail: 'Aprendizagem indisponível.' },
    }),
  );
  await page.goto('/app/meus-cursos');
  await expect(page.getByRole('alert')).toContainText('Aprendizagem indisponível.');
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
});

test('estudar renderiza blocos da aula e navegação', async ({ page }) => {
  await mockSession(page);
  await page.route('**/api/v1/courses/angular-do-zero', (route) =>
    route.fulfill({ status: 200, json: DETAIL }),
  );
  await page.route('**/api/v1/me/enrollments', (route) =>
    route.fulfill({ status: 200, json: [ENROLLMENT] }),
  );
  await page.route('**/api/v1/lessons/les-1/progress', (route) =>
    route.fulfill({
      status: 200,
      json: {
        userId: 'user-1',
        lessonId: 'les-1',
        courseId: 'course-1',
        positionSeconds: 0,
        completed: false,
        updatedAt: '2026-12-11T00:00:00Z',
      },
    }),
  );
  await page.route('**/api/v1/me/notes', (route) =>
    route.fulfill({ status: 200, json: [] }),
  );
  await page.route('**/api/v1/me/bookmarks', (route) =>
    route.fulfill({ status: 200, json: [] }),
  );
  await page.goto('/app/estudar/angular-do-zero/les-1');
  await expect(page.getByRole('heading', { name: 'Boas-vindas' })).toBeVisible();
  await expect(page.getByText('Bem-vindo ao curso.')).toBeVisible();
  await expect(page.getByText('console.log("oi");')).toBeVisible();
  await expect(page.getByText('Próxima aula: Primeiro componente')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Marcar aula como concluída' }),
  ).toBeVisible();
});

test('creator studio com permissão mostra o painel', async ({ page }) => {
  await mockSession(page, ['course:create']);
  await page.route('**/api/v1/creator/dashboard', (route) =>
    route.fulfill({
      status: 200,
      json: { draft: 1, inReview: 0, approved: 0, published: 0, archived: 0 },
    }),
  );
  await page.goto('/creator');
  await expect(page.getByRole('heading', { name: 'Creator Studio' })).toBeVisible();
  await expect(page.getByText('Rascunhos')).toBeVisible();
});

test('creator studio sem permissão de criação leva ao perfil', async ({ page }) => {
  await mockSession(page, []);
  await page.route('**/api/v1/me', (route) =>
    route.fulfill({
      status: 200,
      json: { id: 'user-1', email: 'joao@example.com', displayName: 'João' },
    }),
  );
  await page.route('**/api/v1/creator-applications', (route) =>
    route.fulfill({ status: 200, json: [] }),
  );
  await page.goto('/creator');
  await expect(page).toHaveURL(/\/app\/perfil/);
});
