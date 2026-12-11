import { DOCUMENT } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { SessionService } from './session.service';
import { CsrfService } from './csrf.service';

const USER = {
  id: 'user-1',
  email: 'joao@example.com',
  displayName: 'João',
  roles: ['STUDENT'],
};

describe('SessionService', () => {
  let service: SessionService;
  let http: HttpTestingController;
  const assign = vi.fn();

  beforeEach(() => {
    assign.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: DOCUMENT, useValue: { defaultView: { location: { assign } } } },
      ],
    });
    service = TestBed.inject(SessionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('restaura a sessão autenticada a partir do cookie', async () => {
    const pending = service.restore();
    http
      .expectOne('/bff/session')
      .flush({ authenticated: true, user: USER, expiresAt: '2026-12-11T15:00:00Z' });
    await pending;
    expect(service.status()).toBe('authenticated');
    expect(service.user()).toEqual(USER);
    expect(service.expiresAt()).toBe('2026-12-11T15:00:00Z');
    expect(service.backendAvailable()).toBe(true);
  });

  it('marca anônimo quando o BFF diz autenticado mas não devolve usuário', async () => {
    const pending = service.restore();
    http.expectOne('/bff/session').flush({ authenticated: true, user: null, expiresAt: null });
    await pending;
    expect(service.status()).toBe('anonymous');
    expect(service.user()).toBeNull();
    expect(service.expiresAt()).toBeNull();
  });

  it('marca anônimo quando o BFF responde sem sessão', async () => {
    const pending = service.restore();
    http
      .expectOne('/bff/session')
      .flush({ authenticated: false, user: null }, { status: 401, statusText: 'Unauthorized' });
    await pending;
    expect(service.status()).toBe('anonymous');
    expect(service.user()).toBeNull();
    expect(service.backendAvailable()).toBe(true);
  });

  it('marca backend indisponível em erro de rede e não rejeita', async () => {
    const pending = service.restore();
    http.expectOne('/bff/session').error(new ProgressEvent('error'));
    await expect(pending).resolves.toBeUndefined();
    expect(service.status()).toBe('anonymous');
    expect(service.backendAvailable()).toBe(false);
  });

  it('login navega para o BFF com o returnUrl', () => {
    service.login('/app/perfil');
    expect(assign).toHaveBeenCalledWith('/bff/login?returnUrl=%2Fapp%2Fperfil');
  });

  it('ensureLoaded não refaz a checagem quando já conhecida', async () => {
    service.status.set('anonymous');
    await service.ensureLoaded();
    http.expectNone('/bff/session');
  });

  it('logout limpa o estado local e volta para /entrar', async () => {
    const csrf = TestBed.inject(CsrfService);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    csrf.token.set('csrf-123');
    service.status.set('authenticated');
    service.user.set(USER);

    const pending = service.logout();
    await Promise.resolve();
    const logoutRequest = http.expectOne('/bff/logout');
    expect(logoutRequest.request.method).toBe('POST');
    expect(logoutRequest.request.headers.get('X-CSRF-Token')).toBe('csrf-123');
    logoutRequest.flush({ loggedOut: 'true' });
    await pending;

    expect(service.status()).toBe('anonymous');
    expect(service.user()).toBeNull();
    expect(csrf.token()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/entrar']);
  });

  it('logout navega para o logoutUrl do BFF quando ele vem na resposta', async () => {
    const csrf = TestBed.inject(CsrfService);
    csrf.token.set('csrf-123');
    service.status.set('authenticated');
    service.user.set(USER);

    const pending = service.logout();
    await Promise.resolve();
    http.expectOne('/bff/logout').flush({
      loggedOut: 'true',
      logoutUrl: 'https://idp.example/logout?post_logout_redirect_uri=http://localhost:4200/',
    });
    await pending;

    expect(assign).toHaveBeenCalledWith(
      'https://idp.example/logout?post_logout_redirect_uri=http://localhost:4200/',
    );
    expect(service.status()).toBe('anonymous');
  });

  it('logout limpa o estado local mesmo sem resposta do BFF', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    service.status.set('authenticated');
    service.user.set(USER);
    const pending = service.logout();
    const csrfRequest = http.expectOne('/bff/csrf');
    csrfRequest.flush({ csrfToken: 'csrf-123' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/bff/logout').error(new ProgressEvent('error'));
    await pending;
    expect(service.status()).toBe('anonymous');
  });
});
