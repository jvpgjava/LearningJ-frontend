import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { creatorGuard } from './creator.guard';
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

describe('creatorGuard', () => {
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

  it('leva anônimo para /entrar com returnUrl', async () => {
    const resultPromise = TestBed.runInInjectionContext(() =>
      creatorGuard(ROUTE, state('/creator')),
    );
    flushSession(false);
    const result = await resultPromise;
    expect(result).toBeInstanceOf(UrlTree);
    expect((result as UrlTree).toString()).toBe('/entrar?returnUrl=%2Fcreator');
  });

  it('permite acesso com course:create global', async () => {
    const resultPromise = TestBed.runInInjectionContext(() =>
      creatorGuard(ROUTE, state('/creator/cursos')),
    );
    flushSession(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/v1/me/permissions').flush({ global: ['course:create'], scoped: [] });
    await expect(resultPromise).resolves.toBe(true);
  });

  it('permite acesso com course:edit de escopo (colaborador)', async () => {
    const resultPromise = TestBed.runInInjectionContext(() =>
      creatorGuard(ROUTE, state('/creator')),
    );
    flushSession(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/v1/me/permissions').flush({
      global: [],
      scoped: [{ scopeType: 'COURSE', scopeId: 'course-1', permissions: ['course:edit'] }],
    });
    await expect(resultPromise).resolves.toBe(true);
  });

  it('permite acesso com creator:review (revisor)', async () => {
    const resultPromise = TestBed.runInInjectionContext(() =>
      creatorGuard(ROUTE, state('/creator')),
    );
    flushSession(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/v1/me/permissions').flush({ global: ['creator:review'], scoped: [] });
    await expect(resultPromise).resolves.toBe(true);
  });

  it('bloqueia autenticado sem permissão de criação e volta para o perfil', async () => {
    const resultPromise = TestBed.runInInjectionContext(() =>
      creatorGuard(ROUTE, state('/creator')),
    );
    flushSession(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/v1/me/permissions').flush({ global: [], scoped: [] });
    const result = await resultPromise;
    expect(result).toBeInstanceOf(UrlTree);
    expect((result as UrlTree).toString()).toBe('/app/perfil');
  });

  it('volta para /app quando as permissões não podem ser verificadas', async () => {
    const resultPromise = TestBed.runInInjectionContext(() =>
      creatorGuard(ROUTE, state('/creator')),
    );
    flushSession(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/v1/me/permissions').error(new ProgressEvent('error'));
    const result = await resultPromise;
    expect(result).toBeInstanceOf(UrlTree);
    expect((result as UrlTree).toString()).toBe('/app');
  });
});
