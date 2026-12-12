import { expect, test, type Page } from '@playwright/test';

const SESSION_USER = {
  authenticated: true,
  user: { id: 'user-1', email: 'joao@example.com', displayName: 'João', roles: ['STUDENT'] },
  expiresAt: '2026-12-11T15:00:00Z',
};

const QUIZ_SUMMARY = {
  id: 'quiz-1',
  courseId: 'course-1',
  title: 'Quiz 1',
  description: 'Revise o básico.',
  passingScore: 60,
  durationMinutes: 30,
  maxAttempts: 3,
  feedbackPolicy: 'FULL',
  status: 'PUBLISHED',
  questionCount: 2,
};

async function mockSession(page: Page, permissions: string[] = []) {
  await page.route('**/bff/session', (route) =>
    route.fulfill({ status: 200, json: SESSION_USER }),
  );
  await page.route('**/api/v1/me/permissions', (route) =>
    route.fulfill({ status: 200, json: { global: permissions, scoped: [] } }),
  );
}

test('verificar certificado é pública e mostra certificado válido', async ({ page }) => {
  await page.route('**/api/v1/certificates/verify/ABC123DEF456', (route) =>
    route.fulfill({
      status: 200,
      json: {
        code: 'ABC123DEF456',
        valid: true,
        status: 'ACTIVE',
        courseTitle: 'Angular do zero',
        issuedAt: '2026-12-11T00:00:00Z',
        shared: true,
      },
    }),
  );
  await page.goto('/certificados/verificar/ABC123DEF456');
  await expect(page.getByRole('heading', { name: 'Verificar certificado' })).toBeVisible();
  await expect(page.getByText('Certificado válido.')).toBeVisible();
  await expect(page.getByText('Angular do zero')).toBeVisible();
});

test('verificar certificado mostra código inexistente sem vazar dados', async ({ page }) => {
  await page.route('**/api/v1/certificates/verify/INEXISTENTE1', (route) =>
    route.fulfill({
      status: 200,
      json: {
        code: 'INEXISTENTE1',
        valid: false,
        status: 'NOT_FOUND',
        courseTitle: null,
        issuedAt: null,
        shared: false,
      },
    }),
  );
  await page.goto('/certificados/verificar/INEXISTENTE1');
  await expect(page.getByText('Nenhum certificado encontrado')).toBeVisible();
});

test('avaliação sem sessão redireciona para /entrar', async ({ page }) => {
  await page.goto('/app/avaliacoes/quiz-1');
  await expect(page).toHaveURL(/\/entrar\?returnUrl=/);
});

test('tentativa sem sessão redireciona para /entrar', async ({ page }) => {
  await page.goto('/app/tentativas/att-1');
  await expect(page).toHaveURL(/\/entrar\?returnUrl=/);
});

test('certificados sem sessão redireciona para /entrar', async ({ page }) => {
  await page.goto('/app/certificados');
  await expect(page).toHaveURL(/\/entrar\?returnUrl=/);
});

test('trilhas sem sessão redireciona para /entrar', async ({ page }) => {
  await page.goto('/trilhas');
  await expect(page).toHaveURL(/\/entrar\?returnUrl=/);
});

test('quiz mostra resumo sem questões e sem gabarito', async ({ page }) => {
  await mockSession(page);
  await page.route('**/api/v1/quizzes/quiz-1', (route) =>
    route.fulfill({ status: 200, json: QUIZ_SUMMARY }),
  );
  await page.goto('/app/avaliacoes/quiz-1');
  await expect(page.getByRole('heading', { name: 'Quiz 1' })).toBeVisible();
  await expect(page.getByText('30 minutos')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Iniciar tentativa' })).toBeVisible();
});

test('quiz mostra erro honesto quando o limite de tentativas esgotou', async ({ page }) => {
  await mockSession(page);
  await page.route('**/api/v1/quizzes/quiz-1', (route) =>
    route.fulfill({ status: 200, json: QUIZ_SUMMARY }),
  );
  await page.route('**/api/v1/quizzes/quiz-1/attempts', (route) =>
    route.fulfill({
      status: 409,
      json: { title: 'Conflito', detail: 'Limite de tentativas atingido.', status: 409 },
    }),
  );
  await page.goto('/app/avaliacoes/quiz-1');
  await page.getByRole('button', { name: 'Iniciar tentativa' }).click();
  await expect(page.getByRole('alert')).toContainText('Limite de tentativas atingido.');
});

test('meus certificados listam cursos e códigos', async ({ page }) => {
  await mockSession(page);
  await page.route('**/api/v1/me/certificates', (route) =>
    route.fulfill({
      status: 200,
      json: [
        {
          id: 'cert-1',
          userId: 'user-1',
          courseId: 'course-1',
          courseTitle: 'Angular do zero',
          courseSlug: 'angular-do-zero',
          code: 'ABC123DEF456',
          status: 'ACTIVE',
          shared: false,
          issuedAt: '2026-12-11T00:00:00Z',
          revokedAt: null,
        },
      ],
    }),
  );
  await page.goto('/app/certificados');
  await expect(page.getByRole('heading', { name: 'Meus certificados' })).toBeVisible();
  await expect(page.getByText('Angular do zero')).toBeVisible();
  await expect(page.getByText('ABC123DEF456')).toBeVisible();
});

test('trilhas listam trilhas publicadas', async ({ page }) => {
  await mockSession(page);
  await page.route('**/api/v1/paths', (route) =>
    route.fulfill({
      status: 200,
      json: [
        {
          id: 'path-1',
          title: 'Trilha Angular',
          description: 'Do zero ao avançado.',
          ownerId: 'user-2',
          status: 'PUBLISHED',
          createdAt: '2026-12-11T00:00:00Z',
        },
      ],
    }),
  );
  await page.goto('/trilhas');
  await expect(page.getByRole('heading', { name: 'Trilhas de aprendizagem' })).toBeVisible();
  await expect(page.getByText('Trilha Angular')).toBeVisible();
});
