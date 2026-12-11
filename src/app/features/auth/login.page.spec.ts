import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { LoginPageComponent } from './login.page';
import { SessionService } from '../../core/auth/session.service';

describe('LoginPageComponent', () => {
  let http: HttpTestingController;
  let router: Router;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    const fixture = TestBed.createComponent(LoginPageComponent);
    return fixture;
  }

  afterEach(() => {
    http.verify();
  });

  it('mostra a página de login quando anônimo', async () => {
    const fixture = await setup();
    fixture.detectChanges();
    http.expectOne('/bff/session').flush({ authenticated: false, user: null });
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Entrar na LearningJ');
    expect(text).toContain('Entrar com a conta LearningJ');
  });

  it('avisa quando o serviço de autenticação não responde', async () => {
    const fixture = await setup();
    fixture.detectChanges();
    http.expectOne('/bff/session').error(new ProgressEvent('error'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'O serviço de autenticação não respondeu.',
    );
  });

  it('redireciona para /app quando já autenticado', async () => {
    const fixture = await setup();
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();
    http.expectOne('/bff/session').flush({
      authenticated: true,
      user: { id: 'u1', email: 'a@b.c', displayName: 'A', roles: [] },
      expiresAt: '2026-12-11T15:00:00Z',
    });
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith('/app');
  });

  it('login navega para o BFF com returnUrl', async () => {
    const fixture = await setup();
    const session = TestBed.inject(SessionService);
    const login = vi.spyOn(session, 'login').mockImplementation(() => undefined);
    fixture.detectChanges();
    http.expectOne('/bff/session').flush({ authenticated: false, user: null });
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('button.btn-primary') as HTMLButtonElement;
    button.click();
    expect(login).toHaveBeenCalledWith('/app');
  });

  it('login usa o returnUrl da query quando válido', async () => {
    await TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const session = TestBed.inject(SessionService);
    const login = vi.spyOn(session, 'login').mockImplementation(() => undefined);
    const harness = await RouterTestingHarness.create('/entrar?returnUrl=/app/perfil');
    http.expectOne('/bff/session').flush({ authenticated: false, user: null });
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    const button = (harness.routeNativeElement as HTMLElement).querySelector(
      'button.btn-primary',
    ) as HTMLButtonElement;
    button.click();
    expect(login).toHaveBeenCalledWith('/app/perfil');
  });
});
