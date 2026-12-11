import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { authInterceptor } from './auth.interceptor';
import { CsrfService } from './csrf.service';
import { SessionService } from './session.service';

describe('authInterceptor', () => {
  let httpClient: HttpClient;
  let http: HttpTestingController;
  let session: SessionService;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    httpClient = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
    session = TestBed.inject(SessionService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    http.verify();
  });

  it('envia o cookie em toda requisição e o CSRF nas mutações', async () => {
    const csrf = TestBed.inject(CsrfService);
    csrf.token.set('csrf-123');

    const pending = firstValueFrom(httpClient.post('/api/v1/me', { displayName: 'João' }));
    const request = http.expectOne('/api/v1/me');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.get('X-CSRF-Token')).toBe('csrf-123');
    request.flush({});
    await expect(pending).resolves.toEqual({});
  });

  it('busca o token CSRF quando não há um em memória', async () => {
    const pending = firstValueFrom(httpClient.post('/api/v1/me', {}));
    const csrfRequest = http.expectOne('/bff/csrf');
    csrfRequest.flush({ csrfToken: 'csrf-novo' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const request = http.expectOne('/api/v1/me');
    expect(request.request.headers.get('X-CSRF-Token')).toBe('csrf-novo');
    request.flush({});
    await expect(pending).resolves.toEqual({});
  });

  it('não envia CSRF em leituras', async () => {
    const pending = firstValueFrom(httpClient.get('/api/v1/me'));
    const request = http.expectOne('/api/v1/me');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.has('X-CSRF-Token')).toBe(false);
    request.flush({});
    await pending;
    http.expectNone('/bff/csrf');
  });

  it('401 com sessão ativa invalida o estado e leva a /entrar', async () => {
    session.status.set('authenticated');
    session.user.set({ id: 'u1', email: 'a@b.c', displayName: 'A', roles: [] });
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const pending = firstValueFrom(httpClient.get('/api/v1/me'));
    http
      .expectOne('/api/v1/me')
      .flush({ title: 'Não autorizado' }, { status: 401, statusText: 'Unauthorized' });
    await expect(pending).rejects.toMatchObject({ status: 401 });
    expect(session.status()).toBe('anonymous');
    expect(navigate).toHaveBeenCalledWith(
      ['/entrar'],
      expect.objectContaining({ queryParams: { returnUrl: '/' } }),
    );
  });

  it('401 na checagem de sessão não redireciona', async () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const pending = firstValueFrom(httpClient.get('/bff/session'));
    http.expectOne('/bff/session').flush({}, { status: 401, statusText: 'Unauthorized' });
    await expect(pending).rejects.toMatchObject({ status: 401 });
    expect(navigate).not.toHaveBeenCalled();
  });
});
