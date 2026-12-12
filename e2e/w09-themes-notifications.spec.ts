import { expect, test, type Page } from '@playwright/test';

const SESSION = {
  authenticated: true,
  user: { id: 'user-1', email: 'joao@example.com', displayName: 'João', roles: ['STUDENT'] },
  expiresAt: '2026-12-12T20:00:00Z',
};

const DARK_TOKENS = {
  colors: {
    background: '#050D1F',
    surface: '#0A1830',
    text: '#FFFFFF',
    mutedText: '#C7D8F2',
    primary: '#38BDF8',
    onPrimary: '#050D1F',
    accent: '#22D3EE',
    border: '#1E3A5F',
    success: '#4ADE80',
    warning: '#FBBF24',
    danger: '#F87171',
  },
  typography: { fontFamily: 'INTER', baseFontSizePx: 16, scaleRatio: 1.25, headingWeight: 700 },
  spacing: { unitPx: 4, density: 'COMFORTABLE' },
  radius: { smallPx: 6, mediumPx: 10, largePx: 16 },
  motion: { enabled: true, durationMs: 200, easing: 'EASE_IN_OUT' },
  assets: [{ key: 'LOGO', assetId: 'learningj-logo-dark' }],
};

async function mockBase(page: Page, permissions: string[] = []) {
  await page.route('**/bff/session', (route) => route.fulfill({ json: SESSION }));
  await page.route('**/bff/csrf', (route) => route.fulfill({ json: { csrfToken: 'csrf-e2e' } }));
  await page.route('**/api/v1/me/permissions', (route) =>
    route.fulfill({ json: { global: permissions, scoped: [] } }),
  );
  await page.route('**/api/v1/me/theme-preference', (route) =>
    route.fulfill({
      json: { seasonalEnabled: true, reducedMotion: false, preferredMode: 'DARK' },
    }),
  );
  await page.route('**/api/v1/themes/active*', (route) =>
    route.fulfill({
      json: {
        slug: 'learningj-base',
        name: 'LearningJ Base',
        kind: 'BASE',
        version: 0,
        mode: 'DARK',
        tokens: DARK_TOKENS,
        seasonal: false,
        scheduleDisplayTimezone: null,
      },
    }),
  );
  await page.route('**/api/v1/me/notifications/unread-count', (route) =>
    route.fulfill({ json: { unreadCount: 2 } }),
  );
}

const NOTIFICATION = {
  id: 'n-1',
  type: 'FOLLOW',
  category: 'SOCIAL',
  actorId: 'user-2',
  targetType: 'USER',
  targetId: 'user-2',
  title: 'Nova seguidora',
  body: 'Maria começou a seguir você.',
  aggregateCount: 1,
  read: false,
  readAt: null,
  createdAt: '2026-12-12T10:00:00Z',
};

test('notificações: badge, lista, marcar lida e preferências', async ({ page }) => {
  await mockBase(page);
  let read = false;
  await page.route('**/api/v1/me/notifications?*', (route) =>
    route.fulfill({
      json: {
        items: [{ ...NOTIFICATION, read, readAt: read ? '2026-12-12T11:00:00Z' : null }],
        nextCursor: null,
        unreadCount: read ? 0 : 2,
      },
    }),
  );
  await page.route('**/api/v1/me/notifications/n-1/read', (route) => {
    read = true;
    return route.fulfill({ status: 204, body: '' });
  });
  await page.route('**/api/v1/me/notification-preferences', (route) =>
    route.fulfill({
      json: {
        emailEnabled: false,
        digestFrequency: 'NONE',
        timezone: 'America/Sao_Paulo',
        categories: [{ category: 'SYSTEM', inAppEnabled: true, emailEnabled: false }],
      },
    }),
  );
  await page.goto('/app/notificacoes');
  await expect(page.getByRole('heading', { name: 'Notificações', exact: true })).toBeVisible();
  await expect(page.getByText('Nova seguidora')).toBeVisible();
  await expect(page.getByLabel(/Notificações, 2 não lidas/)).toBeVisible();
  await page.getByRole('button', { name: 'Marcar como lida' }).click();
  await expect(page.getByRole('button', { name: 'Marcar como lida' })).toHaveCount(0);
  await expect(page.getByText('Preferências de notificação')).toBeVisible();
  await expect(page.getByText('sempre ativa').first()).toBeVisible();
});

test('gamificação: XP, medalhas, meta e ranking opt-in', async ({ page }) => {
  await mockBase(page);
  await page.route('**/api/v1/me/gamification', (route) =>
    route.fulfill({
      json: {
        xp: 350,
        level: 2,
        xpIntoLevel: 50,
        xpForNextLevel: 300,
        currentStreakDays: 4,
        longestStreakDays: 9,
        lastActivityDate: '2026-12-12',
        timezone: 'America/Sao_Paulo',
        leaderboardOptIn: false,
        shareAchievementsOptIn: false,
        achievements: [
          {
            code: 'FIRST_COURSE',
            title: 'Primeiro curso',
            description: 'Conclua um curso.',
            unlocked: true,
            unlockedAt: '2026-12-10T10:00:00Z',
          },
        ],
      },
    }),
  );
  await page.route('**/api/v1/me/goals', (route) => {
    if (route.request().method() === 'POST') {
      return route.fulfill({
        status: 201,
        json: {
          id: 'g-2',
          title: 'Estudar toda semana',
          metric: 'XP',
          targetValue: 100,
          progressValue: 0,
          targetDate: null,
          status: 'ACTIVE',
          completed: false,
          createdAt: '2026-12-12T10:00:00Z',
          completedAt: null,
        },
      });
    }
    return route.fulfill({ json: [] });
  });
  await page.route('**/api/v1/leaderboard*', (route) =>
    route.fulfill({
      json: [{ rank: 1, userId: 'user-9', displayName: 'Ana', xp: 900, level: 4 }],
    }),
  );
  await page.goto('/app/gamificacao');
  await expect(page.getByRole('heading', { name: 'Progresso e conquistas' })).toBeVisible();
  await expect(page.getByText('Primeiro curso')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Ana' })).toBeVisible();
  await page.getByLabel('Título').fill('Estudar toda semana');
  await page.getByRole('button', { name: 'Criar meta' }).click();
  await expect(page.getByText('Estudar toda semana')).toBeVisible();
});

test('aparência: tema ativo do contrato e preferência salva', async ({ page }) => {
  await mockBase(page);
  await page.route('**/api/v1/themes', (route) => route.fulfill({ json: [] }));
  await page.goto('/app/aparencia');
  await expect(page.getByRole('heading', { name: 'Aparência e preferências' })).toBeVisible();
  await expect(page.getByText('LearningJ Base').first()).toBeVisible();
  await page.getByLabel(/Reduzir movimento/).check();
  await page.getByRole('button', { name: 'Salvar na minha conta' }).click();
  await expect(page.getByText(/Preferências de aparência salvas/)).toBeVisible();
});

test('admin de temas exige theme:manage', async ({ page }) => {
  await mockBase(page, []);
  await page.goto('/admin/temas');
  await expect(page).toHaveURL(/\/app$/);
});

test('admin de temas: editor, preview, import inválido e publish', async ({ page }) => {
  await mockBase(page, ['theme:manage', 'theme:publish']);
  const theme = {
    id: 't-1',
    slug: 'inverno-2026',
    name: 'Inverno 2026',
    kind: 'SEASONAL',
    status: 'DRAFT',
    priority: 5,
    currentVersion: 1,
    publishedVersion: null,
    createdAt: '2026-12-12T10:00:00Z',
    updatedAt: '2026-12-12T10:00:00Z',
  };
  await page.route('**/api/v1/admin/themes', (route) => route.fulfill({ json: [theme] }));
  await page.route('**/api/v1/admin/themes/t-1/versions', (route) =>
    route.fulfill({
      json: [{ version: 1, changeNote: 'inicial', createdAt: '2026-12-12T10:00:00Z' }],
    }),
  );
  await page.route('**/api/v1/admin/themes/t-1/schedule', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/v1/admin/themes/preview', (route) =>
    route.fulfill({
      json: {
        tokensLight: null,
        tokensDark: DARK_TOKENS,
        contrastLight: null,
        contrastDark: {
          textOnBackground: 18.5,
          mutedOnBackground: 12.1,
          onPrimaryOnPrimary: 8.2,
          primaryOnBackground: 9.4,
          accentOnBackground: 10.3,
        },
      },
    }),
  );
  await page.route('**/api/v1/admin/themes/t-1/publish', (route) =>
    route.fulfill({ json: { ...theme, status: 'PUBLISHED', publishedVersion: 1 } }),
  );
  await page.goto('/admin/temas');
  await expect(page.getByRole('heading', { name: 'Temas da plataforma' })).toBeVisible();
  await expect(page.getByText('Inverno 2026').first()).toBeVisible();
  await page.getByRole('button', { name: 'Editar' }).click();
  await page.getByRole('button', { name: 'Validar e ver contraste no servidor' }).click();
  await expect(page.getByText('Preview do servidor')).toBeVisible();
  await page
    .getByLabel('Documento JSON')
    .fill('{"schemaVersion":1,"fontUrl":"https://evil.example"}');
  await page.getByRole('button', { name: 'Importar como rascunho' }).click();
  await expect(page.getByText(/Campos desconhecidos rejeitados/)).toBeVisible();
  await page.getByRole('button', { name: 'Publicar versão atual' }).click();
  await expect(page.getByText(/publicado/)).toBeVisible();
});
