import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { IdentityApiService } from '../../core/auth/identity-api.service';
import { AppearancePageComponent } from '../appearance/appearance.page';
import { GamificationPageComponent } from '../gamification/gamification.page';
import { NotificationsPageComponent } from '../notifications/notifications.page';
import { ThemesAdminPageComponent } from './admin/themes-admin.page';
import { TokenEditorComponent } from './admin/token-editor.component';
import { JJNEX_DARK_TOKENS, JJNEX_LIGHT_TOKENS, cloneTokens } from './data-access/theme-contract';

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function providers() {
  return [provideHttpClient(), provideHttpClientTesting(), provideRouter([])];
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

const PREFS = {
  emailEnabled: false,
  digestFrequency: 'NONE',
  timezone: 'America/Sao_Paulo',
  categories: [
    { category: 'SYSTEM', inAppEnabled: true, emailEnabled: false },
    { category: 'SOCIAL', inAppEnabled: true, emailEnabled: true },
  ],
};

describe('NotificationsPageComponent (W09)', () => {
  it('lista, filtra, marca lida sem duplicar no cursor e salva preferências', async () => {
    await TestBed.configureTestingModule({
      imports: [NotificationsPageComponent],
      providers: providers(),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(NotificationsPageComponent);
    fixture.detectChanges();
    http
      .expectOne((req) => req.url === '/api/v1/me/notifications')
      .flush({ items: [NOTIFICATION], nextCursor: 'c2', unreadCount: 1 });
    http.expectOne('/api/v1/me/notification-preferences').flush(PREFS);
    await tick();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Nova seguidora');
    expect(el.textContent).toContain('Sistema');
    const component = fixture.componentInstance;

    const more = component.loadMore();
    http
      .expectOne((req) => req.url === '/api/v1/me/notifications')
      .flush({
        items: [NOTIFICATION, { ...NOTIFICATION, id: 'n-2', title: 'Outra' }],
        nextCursor: null,
        unreadCount: 2,
      });
    await more;
    expect(component.items().map((item) => item.id)).toEqual(['n-1', 'n-2']);

    const read = component.markRead(component.items()[0]);
    http.expectOne('/api/v1/me/notifications/n-1/read').flush(null, {
      status: 204,
      statusText: 'No Content',
    });
    await read;
    expect(component.items()[0].read).toBe(true);

    component.timezone = 'Marte/Olimpo';
    expect(component.timezoneInvalid()).toBe(true);
    component.timezone = 'America/Sao_Paulo';
    const save = component.savePreferences();
    const put = http.expectOne('/api/v1/me/notification-preferences');
    const system = put.request.body.categories.find(
      (row: { category: string }) => row.category === 'SYSTEM',
    );
    expect(system.inAppEnabled).toBe(true);
    put.flush(PREFS);
    await save;
    http.verify();
  });

  it('mostra erro honesto e estado vazio', async () => {
    await TestBed.configureTestingModule({
      imports: [NotificationsPageComponent],
      providers: providers(),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(NotificationsPageComponent);
    fixture.detectChanges();
    http
      .expectOne((req) => req.url === '/api/v1/me/notifications')
      .flush(
        { title: 'Erro', detail: 'Serviço de notificações indisponível.', code: 'x' },
        { status: 503, statusText: 'Service Unavailable' },
      );
    http.expectOne('/api/v1/me/notification-preferences').flush(PREFS);
    await tick();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Serviço de notificações indisponível.',
    );
    http.verify();
  });
});

const SUMMARY = {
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
    {
      code: 'XP_500',
      title: '500 XP',
      description: 'Alcance 500 XP.',
      unlocked: false,
      unlockedAt: null,
    },
  ],
};

const GOAL = {
  id: 'g-1',
  title: 'Ganhar 200 XP',
  metric: 'XP',
  targetValue: 200,
  progressValue: 50,
  targetDate: null,
  status: 'ACTIVE',
  completed: false,
  createdAt: '2026-12-01T10:00:00Z',
  completedAt: null,
};

describe('GamificationPageComponent (W09)', () => {
  it('mostra XP/streak/medalhas, cria e cancela meta, ranking opt-in', async () => {
    await TestBed.configureTestingModule({
      imports: [GamificationPageComponent],
      providers: providers(),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(GamificationPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/v1/me/gamification').flush(SUMMARY);
    http.expectOne('/api/v1/me/goals').flush([GOAL]);
    await tick();
    http
      .expectOne((req) => req.url === '/api/v1/leaderboard')
      .flush([{ rank: 1, userId: 'user-9', displayName: 'Ana', xp: 900, level: 4 }]);
    await tick();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Primeiro curso');
    expect(el.textContent).toContain('Bloqueada');
    expect(el.textContent).toContain('Ana');
    expect(el.textContent).toContain('Um dia de pausa não tira XP');
    const component = fixture.componentInstance;
    expect(component.levelPercent()).toBe(17);
    expect(component.goalPercent(GOAL as never)).toBe(25);

    component.goalTitle = 'Nova meta';
    component.goalTargetValue = 10;
    const create = component.createGoal();
    http.expectOne('/api/v1/me/goals').flush({ ...GOAL, id: 'g-2', title: 'Nova meta' });
    await create;
    expect(component.goals()[0].id).toBe('g-2');

    const cancel = component.cancelGoal(component.goals()[1] as never);
    http.expectOne('/api/v1/me/goals/g-1').flush(null, { status: 204, statusText: 'No Content' });
    await cancel;
    expect(component.goals()[1].status).toBe('CANCELLED');
    http.verify();
  });
});

describe('AppearancePageComponent (W09)', () => {
  it('carrega preferência, temas publicados e salva na conta', async () => {
    await TestBed.configureTestingModule({
      imports: [AppearancePageComponent],
      providers: providers(),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AppearancePageComponent);
    fixture.detectChanges();
    http
      .expectOne('/api/v1/me/theme-preference')
      .flush({ seasonalEnabled: true, reducedMotion: false, preferredMode: 'DARK' });
    await tick();
    http.expectOne('/api/v1/themes').flush([
      {
        id: 't-1',
        slug: 'learningj-base',
        name: 'LearningJ Base',
        kind: 'BASE',
        status: 'PUBLISHED',
        priority: 0,
        currentVersion: 1,
        publishedVersion: 1,
        createdAt: '2026-12-12T10:00:00Z',
        updatedAt: '2026-12-12T10:00:00Z',
      },
    ]);
    await tick();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('LearningJ Base');

    const component = fixture.componentInstance;
    component.seasonalEnabled = false;
    component.reducedMotion = true;
    const save = component.save();
    const put = http.expectOne('/api/v1/me/theme-preference');
    expect(put.request.body).toEqual({
      seasonalEnabled: false,
      reducedMotion: true,
      preferredMode: 'DARK',
    });
    put.flush({ seasonalEnabled: false, reducedMotion: true, preferredMode: 'DARK' });
    await tick();
    http
      .expectOne((req) => req.url.startsWith('/api/v1/themes/active'))
      .error(new ProgressEvent('error'));
    await save;
    http.verify();
  });
});

const THEME = {
  id: 't-1',
  slug: 'inverno-2026',
  name: 'Inverno 2026',
  kind: 'SEASONAL',
  status: 'DRAFT',
  priority: 5,
  currentVersion: 2,
  publishedVersion: null,
  createdAt: '2026-12-12T10:00:00Z',
  updatedAt: '2026-12-12T10:00:00Z',
};

describe('ThemesAdminPageComponent (W09)', () => {
  it('lista, seleciona, preview do servidor, importa inválido e publica com theme:publish', async () => {
    await TestBed.configureTestingModule({
      imports: [ThemesAdminPageComponent],
      providers: providers(),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const identity = TestBed.inject(IdentityApiService);
    identity.permissions.set(['theme:manage', 'theme:publish']);
    identity.permissionsLoaded.set(true);
    const fixture = TestBed.createComponent(ThemesAdminPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/v1/admin/themes').flush([THEME]);
    await tick();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(component.canPublish()).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Inverno 2026');

    const select = component.select(THEME as never);
    http
      .expectOne('/api/v1/admin/themes/t-1/versions')
      .flush([{ version: 2, changeNote: 'ajuste', createdAt: '2026-12-12T10:00:00Z' }]);
    http.expectOne('/api/v1/admin/themes/t-1/schedule').flush([]);
    await select;

    const preview = component.preview();
    http.expectOne('/api/v1/admin/themes/preview').flush({
      tokensLight: JJNEX_LIGHT_TOKENS,
      tokensDark: JJNEX_DARK_TOKENS,
      contrastLight: {
        textOnBackground: 15,
        mutedOnBackground: 7,
        onPrimaryOnPrimary: 6,
        primaryOnBackground: 5,
        accentOnBackground: 4,
      },
      contrastDark: {
        textOnBackground: 18,
        mutedOnBackground: 12,
        onPrimaryOnPrimary: 8,
        primaryOnBackground: 9,
        accentOnBackground: 10,
      },
    });
    await preview;
    expect(component.serverPreview()?.contrastDark?.textOnBackground).toBe(18);

    component.themeJson = JSON.stringify({
      schemaVersion: 1,
      slug: 'x-tema',
      fontUrl: 'https://evil',
    });
    await component.importTheme();
    expect(component.importError()).toContain('desconhecidos');

    const publish = component.publish();
    http
      .expectOne('/api/v1/admin/themes/t-1/publish')
      .flush({ ...THEME, status: 'PUBLISHED', publishedVersion: 2 });
    await tick();
    http.expectOne('/api/v1/admin/themes').flush([{ ...THEME, status: 'PUBLISHED' }]);
    await tick();
    http.expectOne('/api/v1/admin/themes/t-1/versions').flush([]);
    http.expectOne('/api/v1/admin/themes/t-1/schedule').flush([]);
    await tick();
    http
      .expectOne((req) => req.url.startsWith('/api/v1/themes/active'))
      .error(new ProgressEvent('error'));
    await publish;
    http.verify();
  });

  it('sem theme:publish, publicar fica desativado e não chama o backend', async () => {
    await TestBed.configureTestingModule({
      imports: [ThemesAdminPageComponent],
      providers: providers(),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const identity = TestBed.inject(IdentityApiService);
    identity.permissions.set(['theme:manage']);
    identity.permissionsLoaded.set(true);
    const fixture = TestBed.createComponent(ThemesAdminPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/v1/admin/themes').flush([THEME]);
    await tick();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(component.canPublish()).toBe(false);
    component.selected.set(THEME as never);
    await component.publish();
    http.verify();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('theme:publish');
  });

  it('editor rejeita tokens inválidos antes de enviar', async () => {
    await TestBed.configureTestingModule({
      imports: [ThemesAdminPageComponent],
      providers: providers(),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ThemesAdminPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/v1/admin/themes').flush([]);
    await tick();
    const component = fixture.componentInstance;
    const bad = cloneTokens(JJNEX_DARK_TOKENS);
    bad.colors.background = 'url(https://evil.example)';
    component.tokensDark.set(bad);
    await component.preview();
    expect(component.localError()).toContain('Tokens inválidos');
    http.verify();
  });
});

describe('TokenEditorComponent (W09)', () => {
  it('emite tokens tipados e mostra contraste', async () => {
    await TestBed.configureTestingModule({
      imports: [TokenEditorComponent],
      providers: providers(),
    }).compileComponents();
    const fixture = TestBed.createComponent(TokenEditorComponent);
    fixture.componentRef.setInput('title', 'Tokens escuros');
    fixture.componentRef.setInput('idPrefix', 'escuro');
    fixture.componentRef.setInput('tokens', cloneTokens(JJNEX_DARK_TOKENS));
    const emitted: unknown[] = [];
    fixture.componentInstance.tokensChange.subscribe((value) => emitted.push(value));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Prévia local');
    fixture.componentInstance.setColor('primary', '#22D3EE');
    fixture.componentInstance.setAsset('LOGO', 'learningj-logo-dark');
    expect(emitted.length).toBe(2);
    expect(fixture.componentInstance.failures()).toEqual([]);
  });
});

describe('ThemesAdminPageComponent — operações restantes (W09)', () => {
  it('cria, edita, versiona, agenda, exporta, importa e arquiva', async () => {
    await TestBed.configureTestingModule({
      imports: [ThemesAdminPageComponent],
      providers: providers(),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const identity = TestBed.inject(IdentityApiService);
    identity.permissions.set(['theme:manage', 'theme:publish']);
    const fixture = TestBed.createComponent(ThemesAdminPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/v1/admin/themes').flush([]);
    await tick();
    const component = fixture.componentInstance;

    component.newName = 'Inverno 2026';
    component.newSlug = 'inverno-2026';
    const create = component.create();
    const post = http.expectOne('/api/v1/admin/themes');
    expect(post.request.body.tokensDark.colors.background).toBe('#050D1F');
    post.flush(THEME);
    await tick();
    http.expectOne('/api/v1/admin/themes').flush([THEME]);
    await tick();
    http.expectOne('/api/v1/admin/themes/t-1/versions').flush([]);
    http.expectOne('/api/v1/admin/themes/t-1/schedule').flush([]);
    await create;
    expect(component.selected()?.slug).toBe('inverno-2026');

    const update = component.updateMeta();
    http.expectOne('/api/v1/admin/themes/t-1').flush({ ...THEME, name: 'Inverno' });
    await tick();
    http.expectOne('/api/v1/admin/themes').flush([THEME]);
    await update;

    const version = component.saveVersion();
    http
      .expectOne('/api/v1/admin/themes/t-1/versions')
      .flush({ version: 3, changeNote: null, createdAt: '2026-12-12T10:00:00Z' });
    await tick();
    http.expectOne('/api/v1/admin/themes').flush([THEME]);
    await tick();
    http.expectOne('/api/v1/admin/themes/t-1/versions').flush([]);
    http.expectOne('/api/v1/admin/themes/t-1/schedule').flush([]);
    await version;

    component.scheduleStart = '2026-12-20T00:00';
    component.scheduleEnd = '2026-12-27T00:00';
    const schedule = component.createSchedule();
    const schedReq = http.expectOne('/api/v1/admin/themes/t-1/schedule');
    expect(schedReq.request.body.startsAt).toContain('2026-12-20');
    schedReq.flush({
      id: 's-1',
      themeId: 't-1',
      startsAt: '2026-12-20T03:00:00Z',
      endsAt: '2026-12-27T03:00:00Z',
      displayTimezone: 'America/Sao_Paulo',
      priority: 0,
      active: false,
    });
    await tick();
    http.expectOne('/api/v1/admin/themes/t-1/versions').flush([]);
    http.expectOne('/api/v1/admin/themes/t-1/schedule').flush([
      {
        id: 's-1',
        themeId: 't-1',
        startsAt: '2026-12-20T03:00:00Z',
        endsAt: '2026-12-27T03:00:00Z',
        displayTimezone: 'America/Sao_Paulo',
        priority: 0,
        active: false,
      },
    ]);
    await schedule;
    expect(component.schedules().length).toBe(1);

    const remove = component.deleteSchedule(component.schedules()[0]);
    http
      .expectOne('/api/v1/admin/themes/t-1/schedule/s-1')
      .flush(null, { status: 204, statusText: 'No Content' });
    await remove;
    expect(component.schedules().length).toBe(0);

    const exported = component.exportTheme();
    http.expectOne('/api/v1/admin/themes/t-1/export').flush({
      schemaVersion: 1,
      slug: 'inverno-2026',
      name: 'Inverno 2026',
      kind: 'SEASONAL',
      priority: 5,
      tokensLight: JJNEX_LIGHT_TOKENS,
      tokensDark: JJNEX_DARK_TOKENS,
    });
    await exported;
    expect(component.themeJson).toContain('inverno-2026');

    const rollback = component.rollback(1);
    http.expectOne('/api/v1/admin/themes/t-1/rollback').flush({ ...THEME, currentVersion: 4 });
    await tick();
    http.expectOne('/api/v1/admin/themes').flush([THEME]);
    await tick();
    http.expectOne('/api/v1/admin/themes/t-1/versions').flush([]);
    http.expectOne('/api/v1/admin/themes/t-1/schedule').flush([]);
    await tick();
    http
      .expectOne((req) => req.url.startsWith('/api/v1/themes/active'))
      .error(new ProgressEvent('error'));
    await rollback;

    const archive = component.archive();
    http.expectOne('/api/v1/admin/themes/t-1').flush({ ...THEME, status: 'ARCHIVED' });
    await tick();
    http.expectOne('/api/v1/admin/themes').flush([{ ...THEME, status: 'ARCHIVED' }]);
    await tick();
    http
      .expectOne((req) => req.url.startsWith('/api/v1/themes/active'))
      .error(new ProgressEvent('error'));
    await archive;
    expect(component.selected()?.status).toBe('ARCHIVED');
    http.verify();
  });
});
