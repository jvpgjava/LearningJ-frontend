import { expect, test, type Page } from '@playwright/test';

const SESSION_USER = {
  authenticated: true,
  user: { id: 'user-1', email: 'joao@example.com', displayName: 'João', roles: ['STUDENT'] },
  expiresAt: '2026-12-11T15:00:00Z',
};

const CONVERSATION = {
  id: 'conv-1',
  courseId: 'course-1',
  lessonId: null,
  title: null,
  status: 'ACTIVE',
  createdAt: '2026-12-11T00:00:00Z',
  updatedAt: '2026-12-11T00:00:00Z',
};

const USAGE = {
  periodStart: '2026-12-11T00:00:00Z',
  periodEnd: '2026-12-12T00:00:00Z',
  requestsUsed: 1,
  requestBudget: 50,
  tokensUsed: 10,
  tokenBudget: 10000,
  estimatedCostMicros: 0,
  provider: 'offline-extractive',
  model: 'none',
  fallback: true,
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

const HISTORY_AFTER_SEND = [
  {
    id: 'm-1',
    role: 'USER',
    content: 'O que é fotossíntese?',
    status: 'COMPLETED',
    provider: null,
    model: null,
    citations: [],
    createdAt: '2026-12-11T00:00:00Z',
  },
  {
    id: 'm-2',
    role: 'ASSISTANT',
    content: 'A fotossíntese converte luz em energia.',
    status: 'COMPLETED',
    provider: 'offline-extractive',
    model: 'none',
    citations: [
      {
        citationId: 'cit-1',
        materialId: 'mat-12345678',
        revision: 2,
        locator: 'seção: Luz',
        revoked: false,
      },
    ],
    createdAt: '2026-12-11T00:01:00Z',
  },
];

async function mockTutor(page: Page, historyAfterSend: unknown[] = []) {
  let sent = false;
  await page.route('**/api/v1/ai/conversations?*', (route) =>
    route.fulfill({ status: 200, json: [CONVERSATION] }),
  );
  await page.route('**/api/v1/ai/me/usage', (route) => route.fulfill({ status: 200, json: USAGE }));
  await page.route('**/api/v1/ai/conversations/conv-1/messages?*', (route) =>
    route.fulfill({
      status: 200,
      json: { messages: sent ? historyAfterSend : [], nextCursor: null },
    }),
  );
  return () => {
    sent = true;
  };
}

test('tutor sem sessão redireciona para /entrar', async ({ page }) => {
  await page.goto('/app/tutor/course-1');
  await expect(page).toHaveURL(/\/entrar\?returnUrl=/);
});

test('tutor mostra quota, fallback rotulado e resposta com fonte', async ({ page }) => {
  await mockSession(page);
  const markSent = await mockTutor(page, HISTORY_AFTER_SEND);
  await page.route('**/api/v1/ai/conversations/conv-1/messages', (route) => {
    if (route.request().method() !== 'POST') {
      return route.fallback();
    }
    markSent();
    return route.fulfill({
      status: 200,
      contentType: 'text/event-stream',
      body:
        'event: metadata\ndata: {"conversationId":"conv-1","userMessageId":"m-1","provider":"offline-extractive","model":"none","fallback":true,"sourceCount":1,"replayed":false}\n\n' +
        'event: delta\ndata: {"text":"A fotossíntese converte luz em energia."}\n\n' +
        'event: citation\ndata: {"citationId":"cit-1","materialId":"mat-12345678","revision":2,"locator":"seção: Luz","revoked":false}\n\n' +
        'event: done\ndata: {"assistantMessageId":"m-2","status":"COMPLETED","promptTokens":10,"completionTokens":5,"estimatedCostMicros":0}\n\n',
    });
  });
  await page.goto('/app/tutor/course-1');
  await expect(page.getByRole('heading', { name: 'Tutor do curso' })).toBeVisible();
  await expect(page.getByText(/1\/50 requisições/)).toBeVisible();
  await expect(page.getByText(/modo extrativo offline/)).toBeVisible();
  await page.getByLabel(/Sua pergunta/).fill('O que é fotossíntese?');
  const sendButton = page.getByRole('button', { name: 'Enviar ao tutor' });
  await sendButton.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('A fotossíntese converte luz em energia.').first()).toBeVisible();
  await expect(page.getByText(/seção: Luz/).first()).toBeVisible();
  await expect(page.getByText('Resposta concluída.')).toBeVisible();
});

test('tutor trata 429 quota_exceeded com honestidade', async ({ page }) => {
  await mockSession(page);
  await mockTutor(page);
  await page.route('**/api/v1/ai/conversations/conv-1/messages', (route) => {
    if (route.request().method() !== 'POST') {
      return route.fallback();
    }
    return route.fulfill({
      status: 429,
      json: { title: 'Quota', status: 429, code: 'quota_exceeded' },
    });
  });
  await page.goto('/app/tutor/course-1');
  await page.getByLabel(/Sua pergunta/).fill('Pergunta');
  const sendButton = page.getByRole('button', { name: 'Enviar ao tutor' });
  await sendButton.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toContainText('Limite diário de IA excedido');
});

test('políticas de IA exigem ai:manage e salvam pelo PATCH real', async ({ page }) => {
  await mockSession(page, ['ai:manage']);
  await page.route('**/api/v1/admin/ai/policies', (route) => {
    if (route.request().method() === 'PATCH') {
      return route.fulfill({
        status: 200,
        json: {
          dailyTokenBudget: 10000,
          dailyRequestBudget: 80,
          maxConcurrentPerUser: 2,
          maxOutputTokens: 1024,
          updatedAt: '2026-12-11T01:00:00Z',
          updatedBy: 'user-1',
        },
      });
    }
    return route.fulfill({
      status: 200,
      json: {
        dailyTokenBudget: 10000,
        dailyRequestBudget: 50,
        maxConcurrentPerUser: 2,
        maxOutputTokens: 1024,
        updatedAt: null,
        updatedBy: null,
      },
    });
  });
  await page.goto('/admin/ia');
  await expect(page.getByRole('heading', { name: 'Políticas de IA' })).toBeVisible();
  await page.getByLabel(/Orçamento diário de requisições/).fill('80');
  const saveButton = page.getByRole('button', { name: 'Salvar política' });
  await saveButton.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText(/Última atualização/)).toBeVisible();
});

test('sem ai:manage, /admin/ia volta para a área do aluno', async ({ page }) => {
  await mockSession(page, []);
  await page.goto('/admin/ia');
  await expect(page).toHaveURL(/\/app$/);
});
