import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CsrfService } from './csrf.service';

describe('CsrfService', () => {
  let service: CsrfService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CsrfService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('busca o token uma vez e reutiliza da memória', async () => {
    const first = service.ensureToken();
    http.expectOne('/bff/csrf').flush({ csrfToken: 'csrf-123' });
    await expect(first).resolves.toBe('csrf-123');
    expect(service.token()).toBe('csrf-123');

    await expect(service.ensureToken()).resolves.toBe('csrf-123');
    http.expectNone('/bff/csrf');
  });

  it('retorna null quando o BFF não responde', async () => {
    const result = service.ensureToken();
    http.expectOne('/bff/csrf').error(new ProgressEvent('error'));
    await expect(result).resolves.toBeNull();
    expect(service.token()).toBeNull();
  });

  it('limpa o token', async () => {
    const pending = service.ensureToken();
    http.expectOne('/bff/csrf').flush({ csrfToken: 'csrf-123' });
    await pending;
    service.clear();
    expect(service.token()).toBeNull();
  });
});
