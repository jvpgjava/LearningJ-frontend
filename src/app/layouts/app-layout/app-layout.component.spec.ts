import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AppLayoutComponent } from './app-layout.component';
import { SessionService } from '../../core/auth/session.service';

const USER = {
  id: 'user-1',
  email: 'joao@example.com',
  displayName: 'João',
  roles: ['STUDENT'],
};

describe('AppLayoutComponent', () => {
  let http: HttpTestingController;

  async function setup(authenticated: boolean) {
    await TestBed.configureTestingModule({
      imports: [AppLayoutComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const session = TestBed.inject(SessionService);
    if (authenticated) {
      session.status.set('authenticated');
      session.user.set(USER);
    }
    const fixture = TestBed.createComponent(AppLayoutComponent);
    fixture.detectChanges();
    return { fixture, session };
  }

  afterEach(() => {
    http.verify();
  });

  it('sai e limpa a sessão ao clicar em Sair', async () => {
    const { fixture, session } = await setup(true);
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const button = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) => element.textContent?.trim() === 'Sair',
    ) as HTMLButtonElement;
    expect(button).toBeTruthy();
    button.click();
    const csrf = http.expectOne('/bff/csrf');
    csrf.flush({ token: 'csrf-123' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const logout = http.expectOne('/bff/logout');
    logout.flush(null);
    await fixture.whenStable();
    expect(session.status()).toBe('anonymous');
  });
});
