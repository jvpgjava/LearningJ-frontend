import { DOCUMENT } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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
    http.expectOne('/bff/session').flush({ authenticated: true, user: USER });
    await pending;
    expect(service.status()).toBe('authenticated');
    expect(service.user()).toEqual(USER);
    expect(service.backendAvailable()).toBe(true);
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

  it('logout limpa o estado local e volta ao início', async () => {
    const csrf = TestBed.inject(CsrfService);
    csrf.token.set('csrf-123');
    service.status.set('authenticated');
    service.user.set(USER);

    const pending = service.logout();
    await Promise.resolve();
    const logoutRequest = http.expectOne('/bff/logout');
    expect(logoutRequest.request.method).toBe('POST');
    expect(logoutRequest.request.headers.get('X-CSRF-Token')).toBe('csrf-123');
    logoutRequest.flush(null);
    await pending;

    expect(service.status()).toBe('anonymous');
    expect(service.user()).toBeNull();
    expect(csrf.token()).toBeNull();
  });

  it('logout limpa o estado local mesmo sem resposta do BFF', async () => {
    service.status.set('authenticated');
    service.user.set(USER);
    const pending = service.logout();
    const csrfRequest = http.expectOne('/bff/csrf');
    csrfRequest.flush({ token: 'csrf-123' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/bff/logout').error(new ProgressEvent('error'));
    await pending;
    expect(service.status()).toBe('anonymous');
  });
});
