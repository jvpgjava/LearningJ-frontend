import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { GamificationApiService } from '../../gamification/data-access/gamification-api.service';
import {
  NotificationStateService,
  NotificationsApiService,
} from '../../notifications/data-access/notifications-api.service';
import { JJNEX_DARK_TOKENS } from './theme-contract';
import { ThemesApiService } from './themes-api.service';

describe('clientes W09 (contratos F07)', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('notificações: lista com cursor/filtro e atualiza badge', async () => {
    const api = TestBed.inject(NotificationsApiService);
    const state = TestBed.inject(NotificationStateService);
    const promise = firstValueFrom(api.list(true, 'cursor-1'));
    const req = http.expectOne((r) => r.url === '/api/v1/me/notifications');
    expect(req.request.params.get('unreadOnly')).toBe('true');
    expect(req.request.params.get('cursor')).toBe('cursor-1');
    expect(req.request.params.get('limit')).toBe('20');
    req.flush({ items: [], nextCursor: null, unreadCount: 3 });
    await promise;
    expect(state.unreadCount()).toBe(3);

    const all = firstValueFrom(api.markAllRead());
    http.expectOne('/api/v1/me/notifications/read-all').flush({ markedRead: 3 });
    await all;
    expect(state.unreadCount()).toBe(0);
  });

  it('notificações: marcar lida e preferências', async () => {
    const api = TestBed.inject(NotificationsApiService);
    const read = firstValueFrom(api.markRead('n-1'));
    const req = http.expectOne('/api/v1/me/notifications/n-1/read');
    expect(req.request.method).toBe('POST');
    req.flush(null, { status: 204, statusText: 'No Content' });
    await read;

    const prefs = {
      emailEnabled: true,
      digestFrequency: 'DAILY' as const,
      timezone: 'America/Sao_Paulo',
      categories: [{ category: 'SOCIAL' as const, inAppEnabled: true, emailEnabled: false }],
    };
    const saved = firstValueFrom(api.updatePreferences(prefs));
    const put = http.expectOne('/api/v1/me/notification-preferences');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual(prefs);
    put.flush(prefs);
    expect(await saved).toEqual(prefs);
  });

  it('gamificação: resumo, metas, leaderboard e preferências', async () => {
    const api = TestBed.inject(GamificationApiService);
    const summary = firstValueFrom(api.summary());
    http.expectOne('/api/v1/me/gamification').flush({ xp: 10 });
    expect((await summary).xp).toBe(10);

    const goal = firstValueFrom(
      api.createGoal({ title: 'Meta', metric: 'XP', targetValue: 100, targetDate: null }),
    );
    const post = http.expectOne('/api/v1/me/goals');
    expect(post.request.body.metric).toBe('XP');
    post.flush({ id: 'g-1' });
    expect((await goal).id).toBe('g-1');

    const board = firstValueFrom(api.leaderboard(500));
    const req = http.expectOne((r) => r.url === '/api/v1/leaderboard');
    expect(req.request.params.get('limit')).toBe('100');
    req.flush([]);
    expect(await board).toEqual([]);
  });

  it('temas: ativo, preview, publish, rollback, agenda, import/export', async () => {
    const api = TestBed.inject(ThemesApiService);
    const active = firstValueFrom(api.activeTheme('DARK'));
    const req = http.expectOne((r) => r.url === '/api/v1/themes/active');
    expect(req.request.params.get('mode')).toBe('DARK');
    req.flush({ slug: 'learningj-base' });
    expect((await active).slug).toBe('learningj-base');

    const preview = firstValueFrom(api.adminPreview(null, JJNEX_DARK_TOKENS));
    const post = http.expectOne('/api/v1/admin/themes/preview');
    expect(post.request.body.tokensDark.colors.background).toBe('#050D1F');
    post.flush({
      tokensLight: null,
      tokensDark: JJNEX_DARK_TOKENS,
      contrastLight: null,
      contrastDark: {},
    });
    await preview;

    const publish = firstValueFrom(api.adminPublish('t-1', 2));
    const pub = http.expectOne('/api/v1/admin/themes/t-1/publish');
    expect(pub.request.body).toEqual({ version: 2 });
    pub.flush({ id: 't-1' });
    await publish;

    const rollback = firstValueFrom(api.adminRollback('t-1', 1));
    http.expectOne('/api/v1/admin/themes/t-1/rollback').flush({ id: 't-1' });
    await rollback;

    const schedule = firstValueFrom(
      api.adminCreateSchedule('t-1', {
        startsAt: '2026-12-20T00:00:00Z',
        endsAt: '2026-12-27T00:00:00Z',
        displayTimezone: 'America/Sao_Paulo',
        priority: 10,
      }),
    );
    http.expectOne('/api/v1/admin/themes/t-1/schedule').flush({ id: 's-1' });
    expect((await schedule).id).toBe('s-1');

    const exported = firstValueFrom(api.adminExport('t-1'));
    http.expectOne('/api/v1/admin/themes/t-1/export').flush({ schemaVersion: 1, slug: 'x-tema' });
    expect((await exported).slug).toBe('x-tema');
  });
});
