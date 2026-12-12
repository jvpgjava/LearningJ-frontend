import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AppLayoutComponent } from './app-layout.component';
import { IdentityApiService } from '../../core/auth/identity-api.service';
import { SessionService } from '../../core/auth/session.service';

const USER = {
  id: 'user-1',
  email: 'joao@example.com',
  displayName: 'João',
  roles: ['STUDENT'],
};

describe('AppLayoutComponent', () => {
  let http: HttpTestingController;

  async function setup(authenticated: boolean, permissions: readonly string[] = []) {
    await TestBed.configureTestingModule({
      imports: [AppLayoutComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const session = TestBed.inject(SessionService);
    const identity = TestBed.inject(IdentityApiService);
    if (authenticated) {
      session.status.set('authenticated');
      session.user.set(USER);
      identity.permissions.set(permissions);
      identity.permissionsLoaded.set(true);
    }
    const fixture = TestBed.createComponent(AppLayoutComponent);
    fixture.detectChanges();
    for (const req of http.match('/api/v1/me/notifications/unread-count')) {
      req.flush({ unreadCount: 2 });
    }
    fixture.detectChanges();
    return { fixture, session, identity };
  }

  afterEach(() => {
    http.verify();
  });

  it('mostra o link de acessos quando há uma permissão real do catálogo', async () => {
    const { fixture } = await setup(true, ['role:assign']);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Acessos');
    expect(text).toContain('Meu perfil');
    expect(fixture.nativeElement.querySelector('.unread-badge')?.textContent).toContain('2');
  });

  it('não mostra o link de acessos sem a permissão', async () => {
    const { fixture } = await setup(true, []);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('Acessos');
  });

  it('busca as permissões na inicialização quando autenticado', async () => {
    await TestBed.configureTestingModule({
      imports: [AppLayoutComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const session = TestBed.inject(SessionService);
    session.status.set('authenticated');
    session.user.set(USER);
    const fixture = TestBed.createComponent(AppLayoutComponent);
    fixture.detectChanges();
    http.expectOne('/api/v1/me/notifications/unread-count').flush({ unreadCount: 0 });
    http.expectOne('/api/v1/me/permissions').flush({ global: ['role:assign'], scoped: [] });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Acessos');
  });

  it('não quebra quando a busca de permissões falha', async () => {
    await TestBed.configureTestingModule({
      imports: [AppLayoutComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const session = TestBed.inject(SessionService);
    session.status.set('authenticated');
    session.user.set(USER);
    const fixture = TestBed.createComponent(AppLayoutComponent);
    fixture.detectChanges();
    http.expectOne('/api/v1/me/notifications/unread-count').flush({ unreadCount: 0 });
    http.expectOne('/api/v1/me/permissions').error(new ProgressEvent('error'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Acessos');
  });

  it('agrupa rotas secundárias no menu Mais acessível', async () => {
    const { fixture } = await setup(true, []);
    const button = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) => element.textContent?.includes('Mais'),
    ) as HTMLButtonElement;
    const panel = fixture.nativeElement.querySelector('#menu-mais') as HTMLElement;
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(panel.hidden).toBe(true);
    expect(panel.textContent).toContain('Certificados');
    expect(panel.textContent).toContain('Meu perfil');
    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(panel.hidden).toBe(false);
  });

  it('sai e limpa a sessão ao clicar em Sair', async () => {
    const { fixture, session } = await setup(true, []);
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const button = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) => element.textContent?.trim() === 'Sair',
    ) as HTMLButtonElement;
    expect(button).toBeTruthy();
    button.click();
    const csrf = http.expectOne('/bff/csrf');
    csrf.flush({ csrfToken: 'csrf-123' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const logout = http.expectOne('/bff/logout');
    logout.flush({ loggedOut: 'true' });
    await fixture.whenStable();
    expect(session.status()).toBe('anonymous');
  });
});
