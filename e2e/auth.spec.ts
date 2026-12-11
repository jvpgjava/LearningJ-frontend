import { expect, test } from '@playwright/test';

const SESSION_USER = {
  authenticated: true,
  user: { id: 'user-1', email: 'joao@example.com', displayName: 'João', roles: ['STUDENT'] },
  expiresAt: '2026-12-11T15:00:00Z',
};

test('página de login explica o fluxo e dispara a navegação ao BFF', async ({ page }) => {
  await page.goto('/entrar');
  await expect(page.getByRole('heading', { name: 'Entrar na LearningJ' })).toBeVisible();
  const request = page.waitForRequest((url) => url.url().includes('/bff/login'));
  await page.getByRole('button', { name: 'Entrar com a conta LearningJ' }).click();
  await request;
});

test('área do aluno sem sessão redireciona para /entrar', async ({ page }) => {
  await page.goto('/app/perfil');
  await expect(page).toHaveURL(/\/entrar\?returnUrl=/);
  await expect(page.getByRole('heading', { name: 'Entrar na LearningJ' })).toBeVisible();
});

test('painel admin sem sessão redireciona para /entrar', async ({ page }) => {
  await page.goto('/admin/acessos');
  await expect(page).toHaveURL(/\/entrar\?returnUrl=/);
});

test('perfil mostra erro honesto quando a API falha', async ({ page }) => {
  await page.route('**/bff/session', (route) =>
    route.fulfill({ status: 200, json: SESSION_USER }),
  );
  await page.route('**/api/v1/me', (route) =>
    route.fulfill({
      status: 503,
      json: { title: 'Serviço indisponível', status: 503, detail: 'Identity indisponível.' },
    }),
  );
  await page.route('**/api/v1/me/permissions', (route) =>
    route.fulfill({ status: 200, json: { global: [], scoped: [] } }),
  );
  await page.route('**/api/v1/creator-applications', (route) =>
    route.fulfill({ status: 200, json: [] }),
  );
  await page.goto('/app/perfil');
  await expect(page.getByRole('heading', { name: 'Meu perfil' })).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('Identity indisponível.');
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
});

test('401 na API invalida a sessão e leva a /entrar', async ({ page }) => {
  await page.route('**/bff/session', (route) =>
    route.fulfill({ status: 200, json: SESSION_USER }),
  );
  await page.route('**/api/v1/me', (route) =>
    route.fulfill({ status: 401, json: { title: 'Não autorizado', status: 401 } }),
  );
  await page.route('**/api/v1/me/permissions', (route) =>
    route.fulfill({ status: 200, json: { global: [], scoped: [] } }),
  );
  await page.route('**/api/v1/creator-applications', (route) =>
    route.fulfill({ status: 200, json: [] }),
  );
  await page.goto('/app/perfil');
  await expect(page).toHaveURL(/\/entrar/);
  await expect(page.getByRole('heading', { name: 'Entrar na LearningJ' })).toBeVisible();
});
