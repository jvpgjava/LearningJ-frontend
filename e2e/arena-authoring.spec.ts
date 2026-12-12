import { expect, test, type Page } from '@playwright/test';

const SESSION_USER = {
  authenticated: true,
  user: { id: 'user-1', email: 'joao@example.com', displayName: 'João', roles: ['TEACHER'] },
  expiresAt: '2026-12-12T15:00:00Z',
};

const CHALLENGE = {
  id: 'ch-1',
  status: 'PUBLISHED',
  version: 1,
  title: 'Soma de dois números',
  difficulty: 'EASY',
  tags: ['aritmética'],
  objectives: ['Ler entrada'],
  statement: 'Leia dois inteiros e imprima a soma.',
  constraints: ['Inteiros de 32 bits'],
  inputContract: 'Dois inteiros',
  outputContract: 'A soma',
  examples: [{ input: '1 2', output: '3' }],
  starterCode: { JAVA: 'class Main {\n}\n' },
  publicTests: [{ name: 'exemplo', input: '1 2', expectedOutput: '3' }],
  expectedComplexity: 'O(1)',
  hintsCount: 1,
  timeLimitMs: 2000,
  memoryLimitMb: 256,
  maxCodeBytes: 65536,
  executionEnabled: false,
};

const JOB = {
  id: 'job-1',
  kind: 'QUIZ',
  status: 'PENDING_REVIEW',
  topic: 'Frações',
  difficulty: 'EASY',
  language: null,
  promptVersion: 'generation-v1',
  provider: 'offline-structured',
  model: 'none',
  fallback: true,
  createdAt: '2026-12-12T00:00:00Z',
  updatedAt: '2026-12-12T00:00:00Z',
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

test('arena sem sessão redireciona para /entrar', async ({ page }) => {
  await page.goto('/app/desafios');
  await expect(page).toHaveURL(/\/entrar\?returnUrl=/);
});

test('catálogo vazio explica o gate R04', async ({ page }) => {
  await mockSession(page);
  await page.route('**/api/v1/challenges?*', (route) => route.fulfill({ status: 200, json: [] }));
  await page.goto('/app/desafios');
  await expect(page.getByRole('heading', { name: 'Code Arena' })).toBeVisible();
  await expect(page.getByText(/gate R04/)).toBeVisible();
});

test('detalhe com flag desativada desabilita submissão e revela dica', async ({ page }) => {
  await mockSession(page);
  await page.route('**/api/v1/challenges/ch-1', (route) =>
    route.fulfill({ status: 200, json: CHALLENGE }),
  );
  await page.route('**/api/v1/submissions?*', (route) => route.fulfill({ status: 200, json: [] }));
  await page.route('**/api/v1/challenges/ch-1/hints/1', (route) =>
    route.fulfill({ status: 200, json: { challengeId: 'ch-1', level: 1, hint: 'Use Scanner.' } }),
  );
  await page.goto('/app/desafios/ch-1');
  await expect(page.getByRole('heading', { name: 'Soma de dois números' })).toBeVisible();
  await expect(page.getByText(/Execução desativada/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submeter solução' })).toBeDisabled();
  await expect(page.getByLabel(/Código da solução/)).toHaveValue(/class Main/);
  const hintButton = page.getByRole('button', { name: 'Revelar próxima dica' });
  await hintButton.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Use Scanner.')).toBeVisible();
});

test('autoria IA exige ai:generate e revisa com fallback rotulado', async ({ page }) => {
  await mockSession(page, ['ai:generate']);
  let status = 'PENDING_REVIEW';
  await page.route('**/api/v1/ai/generations?*', (route) =>
    route.fulfill({ status: 200, json: [{ ...JOB, status }] }),
  );
  await page.route('**/api/v1/ai/generations/job-1', (route) =>
    route.fulfill({
      status: 200,
      json: {
        ...JOB,
        status,
        content: { title: 'Frações' },
        answerKey: [{ index: 0, correctIndex: 1, explanation: 'Metade de 2.' }],
      },
    }),
  );
  await page.route('**/api/v1/ai/generations/job-1/review', (route) => {
    status = 'APPROVED';
    return route.fulfill({ status: 200, json: { ...JOB, status } });
  });
  await page.goto('/creator/ia');
  await expect(page.getByRole('heading', { name: 'Autoria com IA' })).toBeVisible();
  const detailsButton = page.getByRole('button', { name: 'Detalhes' });
  await detailsButton.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText(/gerador offline determinístico/)).toBeVisible();
  await expect(page.getByText(/Gabarito \(visível só para você/)).toBeVisible();
  const approveButton = page.getByRole('button', { name: 'Aprovar rascunho' });
  await approveButton.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Importar como rascunho' })).toBeVisible();
});

test('sem ai:generate, /creator/ia volta para a área do aluno', async ({ page }) => {
  await mockSession(page, []);
  await page.goto('/creator/ia');
  await expect(page).toHaveURL(/\/app$/);
});

test('gestão de desafios mostra 503 ao validar com execução desativada', async ({ page }) => {
  await mockSession(page, ['challenge:manage']);
  const manage = {
    id: 'ch-1',
    ownerId: 'user-1',
    status: 'APPROVED',
    version: 1,
    publishedVersion: null,
    validationStatus: 'NOT_VALIDATED',
    validatedVersion: null,
    content: {
      title: 'Soma',
      difficulty: 'EASY',
      tags: ['aritmética'],
      objectives: ['Ler entrada'],
      statement: 'Some.',
      constraints: ['Inteiros'],
      inputContract: 'Dois inteiros',
      outputContract: 'A soma',
      examples: [{ input: '1 2', output: '3' }],
      starterCode: { JAVA: 'class Main {}' },
      referenceSolution: { language: 'JAVA', code: 'class Main {}' },
      publicTests: [{ name: 'exemplo', input: '1 2', expectedOutput: '3' }],
      hiddenTests: [{ name: 'oculto', input: '4 5', expectedOutput: '9' }],
      expectedComplexity: 'O(1)',
      hints: ['Use Scanner'],
      rationale: 'Aquecimento',
    },
    executionEnabled: false,
  };
  await page.route('**/api/v1/creator/challenges?*', (route) =>
    route.fulfill({ status: 200, json: [manage] }),
  );
  await page.route('**/api/v1/creator/ai-drafts?*', (route) =>
    route.fulfill({ status: 200, json: [] }),
  );
  await page.route('**/api/v1/creator/challenges/ch-1/validate', (route) =>
    route.fulfill({
      status: 503,
      json: { title: 'Disabled', status: 503, code: 'challenge_execution_disabled' },
    }),
  );
  await page.goto('/creator/desafios');
  await expect(page.getByRole('heading', { name: 'Meus desafios' })).toBeVisible();
  const validateButton = page.getByRole('button', { name: 'Validar no runner' });
  await validateButton.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toContainText('Execução de código desativada');
});
