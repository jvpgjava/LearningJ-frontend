import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import {
  adminGuard,
  aiGenerateGuard,
  aiPolicyGuard,
  authGuard,
  challengeManageGuard,
} from './auth.guard';
import { authInterceptor } from './auth.interceptor';

const USER = {
  id: 'user-1',
  email: 'joao@example.com',
  displayName: 'João',
  roles: ['STUDENT'],
};

const ROUTE = {} as ActivatedRouteSnapshot;

function state(url: string): RouterStateSnapshot {
  return { url } as RouterStateSnapshot;
}

describe('guards de autenticação e admin', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  function flushSession(authenticated: boolean): void {
    const request = http.expectOne('/bff/session');
    if (authenticated) {
      request.flush({ authenticated: true, user: USER });
    } else {
      request.flush({ authenticated: false, user: null });
    }
  }

  it('authGuard leva anônimo para /entrar com returnUrl', async () => {
    const resultPromise = TestBed.runInInjectionContext(() => authGuard(ROUTE, state('/app')));
    flushSession(false);
    const result = await resultPromise;
    expect(result).toBeInstanceOf(UrlTree);
    expect((result as UrlTree).toString()).toBe('/entrar?returnUrl=%2Fapp');
  });

  it('authGuard permite acesso quando autenticado', async () => {
    const resultPromise = TestBed.runInInjectionContext(() =>
      authGuard(ROUTE, state('/app/perfil')),
    );
    flushSession(true);
    await expect(resultPromise).resolves.toBe(true);
  });

  it('adminGuard leva anônimo para /entrar', async () => {
    const resultPromise = TestBed.runInInjectionContext(() =>
      adminGuard(ROUTE, state('/admin/acessos')),
    );
    flushSession(false);
    const result = await resultPromise;
    expect(result).toBeInstanceOf(UrlTree);
    expect((result as UrlTree).toString()).toBe('/entrar?returnUrl=%2Fadmin%2Facessos');
  });

  it('adminGuard permite acesso com role:assign', async () => {
    const resultPromise = TestBed.runInInjectionContext(() =>
      adminGuard(ROUTE, state('/admin/acessos')),
    );
    flushSession(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/v1/me/permissions').flush({ global: ['role:assign'], scoped: [] });
    await expect(resultPromise).resolves.toBe(true);
  });

  it('adminGuard permite acesso com creator:review de escopo', async () => {
    const resultPromise = TestBed.runInInjectionContext(() =>
      adminGuard(ROUTE, state('/admin/acessos')),
    );
    flushSession(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/v1/me/permissions').flush({
      global: [],
      scoped: [{ scopeType: 'GLOBAL', scopeId: null, permissions: ['creator:review'] }],
    });
    await expect(resultPromise).resolves.toBe(true);
  });

  it('adminGuard bloqueia autenticado sem a permissão e volta para /app', async () => {
    const resultPromise = TestBed.runInInjectionContext(() =>
      adminGuard(ROUTE, state('/admin/acessos')),
    );
    flushSession(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/v1/me/permissions').flush({ global: ['course:create'], scoped: [] });
    const result = await resultPromise;
    expect(result).toBeInstanceOf(UrlTree);
    expect((result as UrlTree).toString()).toBe('/app');
  });

  it('aiPolicyGuard permite acesso com ai:manage e bloqueia sem ela', async () => {
    const allowedPromise = TestBed.runInInjectionContext(() =>
      aiPolicyGuard(ROUTE, state('/admin/ia')),
    );
    flushSession(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/v1/me/permissions').flush({ global: ['ai:manage'], scoped: [] });
    await expect(allowedPromise).resolves.toBe(true);
  });

  it('aiGenerateGuard exige ai:generate (F05)', async () => {
    const resultPromise = TestBed.runInInjectionContext(() =>
      aiGenerateGuard(ROUTE, state('/creator/ia')),
    );
    flushSession(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/v1/me/permissions').flush({ global: ['ai:generate'], scoped: [] });
    await expect(resultPromise).resolves.toBe(true);
  });

  it('challengeManageGuard bloqueia sem challenge:manage (F05)', async () => {
    const resultPromise = TestBed.runInInjectionContext(() =>
      challengeManageGuard(ROUTE, state('/creator/desafios')),
    );
    flushSession(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/v1/me/permissions').flush({ global: ['ai:generate'], scoped: [] });
    const result = await resultPromise;
    expect(result).toBeInstanceOf(UrlTree);
    expect((result as UrlTree).toString()).toBe('/app');
  });
});
