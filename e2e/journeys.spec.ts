import { expect, test, type Page } from '@playwright/test';

const SESSION_USER = {
  authenticated: true,
  user: { id: 'user-1', email: 'joao@example.com', displayName: 'João', roles: ['STUDENT'] },
  expiresAt: '2026-12-11T15:00:00Z',
};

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
          blocks: [{ id: 'blk-1', kind: 'TEXT', content: 'Bem-vindo ao curso.', position: 0 }],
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
  progressPercent: 0,
  lastLessonId: null,
};

async function mockSession(page: Page, permissions: string[] = []) {
  await page.route('**/bff/session', (route) =>
    route.fulfill({ status: 200, json: SESSION_USER }),
  );
  await page.route('**/api/v1/me/permissions', (route) =>
    route.fulfill({ status: 200, json: { global: permissions, scoped: [] } }),
  );
}

test('jornada do aluno: catálogo → detalhe → matrícula → estudar → concluir aula', async ({
  page,
}) => {
  await mockSession(page);
  let enrolled = false;
  await page.route('**/api/v1/categories', (route) => route.fulfill({ status: 200, json: [] }));
  await page.route('**/api/v1/tags', (route) => route.fulfill({ status: 200, json: [] }));
  await page.route('**/api/v1/courses/angular-do-zero', (route) =>
    route.fulfill({ status: 200, json: DETAIL }),
  );
  await page.route('**/api/v1/courses*', (route) =>
    route.fulfill({ status: 200, json: { items: [COURSE], total: 1, page: 0, size: 20 } }),
  );
  await page.route('**/api/v1/me/enrollments', (route) =>
    route.fulfill({ status: 200, json: enrolled ? [ENROLLMENT] : [] }),
  );
  await page.route('**/api/v1/courses/course-1/enrollments', (route) => {
    enrolled = true;
    return route.fulfill({ status: 201, json: ENROLLMENT });
  });
  await page.route('**/api/v1/lessons/les-1/progress', (route) =>
    route.fulfill({
      status: 200,
      json: {
        userId: 'user-1',
        lessonId: 'les-1',
        courseId: 'course-1',
        positionSeconds: 0,
        completed: route.request().method() !== 'GET',
        updatedAt: '2026-12-11T00:00:00Z',
      },
    }),
  );
  await page.route('**/api/v1/me/notes*', (route) => route.fulfill({ status: 200, json: [] }));
  await page.route('**/api/v1/me/bookmarks', (route) => route.fulfill({ status: 200, json: [] }));

  await page.goto('/cursos');
  await page.getByRole('link', { name: /Angular do zero/ }).click();
  await expect(page).toHaveURL(/\/cursos\/angular-do-zero/);
  await page.getByRole('button', { name: 'Matricular-se gratuitamente' }).click();
  await expect(page.getByText(/Você está matriculado/)).toBeVisible();
  await page.getByRole('link', { name: 'Continuar estudando' }).click();
  await expect(page).toHaveURL(/\/app\/estudar\/angular-do-zero\/les-1/);
  await expect(page.getByText('Bem-vindo ao curso.')).toBeVisible();
  await page.getByRole('button', { name: 'Marcar aula como concluída' }).click();
  await expect(page.getByText(/concluída/i).first()).toBeVisible();
});

test('jornada do criador: studio → meus cursos → editor do curso', async ({ page }) => {
  await mockSession(page, ['course:create']);
  await page.route('**/api/v1/creator/dashboard', (route) =>
    route.fulfill({
      status: 200,
      json: { draft: 1, inReview: 0, approved: 0, published: 0, archived: 0 },
    }),
  );
  await page.route('**/api/v1/creator/courses/course-1', (route) =>
    route.fulfill({ status: 200, json: { ...DETAIL, status: 'DRAFT' } }),
  );
  await page.route('**/api/v1/creator/courses', (route) =>
    route.fulfill({ status: 200, json: [{ ...COURSE, status: 'DRAFT' }] }),
  );

  await page.goto('/creator');
  await expect(page.getByRole('heading', { name: 'Creator Studio' })).toBeVisible();
  await page.goto('/creator/cursos');
  await expect(page.getByRole('heading', { name: 'Seus cursos' })).toBeVisible();
  await page.getByRole('link', { name: 'Angular do zero' }).click();
  await expect(page).toHaveURL(/\/creator\/cursos\/course-1/);
  await expect(page.getByRole('heading', { name: 'Editar curso: Angular do zero' })).toBeVisible();
});

test('jornada do admin: painel de acessos lista papéis, organizações e pedidos', async ({
  page,
}) => {
  await mockSession(page, ['role:assign', 'creator:review']);
  await page.route('**/api/v1/admin/roles', (route) =>
    route.fulfill({
      status: 200,
      json: [
        { code: 'STUDENT', description: 'Aluno', rank: 10, permissions: [] },
        { code: 'TEACHER', description: 'Professor', rank: 50, permissions: ['course:create'] },
      ],
    }),
  );
  await page.route('**/api/v1/organizations', (route) =>
    route.fulfill({ status: 200, json: [] }),
  );
  await page.route('**/api/v1/creator-applications*', (route) =>
    route.fulfill({ status: 200, json: [] }),
  );

  await page.goto('/admin/acessos');
  await expect(page.getByRole('heading', { name: 'Painel de acessos' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Papéis' })).toBeVisible();
  await expect(page.getByText('STUDENT', { exact: true })).toBeVisible();
  await expect(page.getByText('TEACHER', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Organizações' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Pedidos de criador em análise' })).toBeVisible();
});
