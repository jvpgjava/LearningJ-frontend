import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const SESSION_USER = {
  authenticated: true,
  user: { id: 'user-1', email: 'joao@example.com', displayName: 'João', roles: ['STUDENT'] },
  expiresAt: '2026-12-11T15:00:00Z',
};

async function mockSession(page: Page, permissions: string[] = []) {
  await page.route('**/bff/session', (route) =>
    route.fulfill({ status: 200, json: SESSION_USER }),
  );
  await page.route('**/api/v1/me/permissions', (route) =>
    route.fulfill({ status: 200, json: { global: permissions, scoped: [] } }),
  );
}

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const summary = results.violations.map(
    (violation) =>
      `${violation.id} (${violation.impact}): ${violation.nodes
        .map((node) => node.target.join(' '))
        .join('; ')}`,
  );
  expect(summary).toEqual([]);
}

test('axe: página inicial sem violações WCAG A/AA', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Aprenda de graça, sem paywall' })).toBeVisible();
  await expectNoAxeViolations(page);
});

test('axe: login sem violações WCAG A/AA', async ({ page }) => {
  await page.goto('/entrar');
  await expect(page.getByRole('heading', { name: 'Entrar na LearningJ' })).toBeVisible();
  await expectNoAxeViolations(page);
});

test('axe: catálogo sem violações WCAG A/AA', async ({ page }) => {
  await page.route('**/api/v1/categories', (route) => route.fulfill({ status: 200, json: [] }));
  await page.route('**/api/v1/tags', (route) => route.fulfill({ status: 200, json: [] }));
  await page.route('**/api/v1/courses*', (route) =>
    route.fulfill({
      status: 200,
      json: {
        items: [
          {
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
          },
        ],
        total: 1,
        page: 0,
        size: 20,
      },
    }),
  );
  await page.goto('/cursos');
  await expect(page.getByText('Angular do zero')).toBeVisible();
  await expectNoAxeViolations(page);
});

test('axe: página de componentes sem violações WCAG A/AA', async ({ page }) => {
  await page.goto('/componentes');
  await expect(page.getByRole('button', { name: 'Abrir diálogo' })).toBeVisible();
  await expectNoAxeViolations(page);
});

test('axe: meus cursos (aluno) sem violações WCAG A/AA', async ({ page }) => {
  await mockSession(page);
  await page.route('**/api/v1/me/enrollments', (route) =>
    route.fulfill({
      status: 200,
      json: [
        {
          userId: 'user-1',
          courseId: 'course-1',
          courseSlug: 'angular-do-zero',
          courseTitle: 'Angular do zero',
          status: 'ACTIVE',
          enrolledAt: '2026-12-11T00:00:00Z',
          completedAt: null,
          progressPercent: 25,
          lastLessonId: 'les-1',
        },
      ],
    }),
  );
  await page.goto('/app/meus-cursos');
  await expect(page.getByRole('heading', { name: 'Meus cursos' })).toBeVisible();
  await expectNoAxeViolations(page);
});

test('axe: creator studio sem violações WCAG A/AA', async ({ page }) => {
  await mockSession(page, ['course:create']);
  await page.route('**/api/v1/creator/dashboard', (route) =>
    route.fulfill({
      status: 200,
      json: { draft: 1, inReview: 0, approved: 0, published: 0, archived: 0 },
    }),
  );
  await page.goto('/creator');
  await expect(page.getByRole('heading', { name: 'Creator Studio' })).toBeVisible();
  await expectNoAxeViolations(page);
});

test('axe: painel de acessos (admin) sem violações WCAG A/AA', async ({ page }) => {
  await mockSession(page, ['role:assign']);
  await page.route('**/api/v1/admin/roles', (route) => route.fulfill({ status: 200, json: [] }));
  await page.route('**/api/v1/organizations', (route) =>
    route.fulfill({ status: 200, json: [] }),
  );
  await page.route('**/api/v1/creator-applications*', (route) =>
    route.fulfill({ status: 200, json: [] }),
  );
  await page.goto('/admin/acessos');
  await expect(page.getByRole('heading', { name: /acessos/i }).first()).toBeVisible();
  await expectNoAxeViolations(page);
});
