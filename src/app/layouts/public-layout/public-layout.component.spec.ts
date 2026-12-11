import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { CsrfService } from '../../core/auth/csrf.service';
import { SessionService } from '../../core/auth/session.service';
import { PublicLayoutComponent } from './public-layout.component';

describe('PublicLayoutComponent', () => {
  it('abre e fecha o menu móvel', async () => {
    await TestBed.configureTestingModule({
      imports: [PublicLayoutComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(PublicLayoutComponent);
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('.menu-button') as HTMLButtonElement;
    expect(button.getAttribute('aria-expanded')).toBe('false');
    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(fixture.nativeElement.querySelector('nav')?.classList.contains('nav-open')).toBe(true);
  });

  it('tem link de pular para o conteúdo', async () => {
    await TestBed.configureTestingModule({
      imports: [PublicLayoutComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(PublicLayoutComponent);
    fixture.detectChanges();
    const skip = fixture.nativeElement.querySelector('.skip-link') as HTMLAnchorElement;
    expect(skip.getAttribute('href')).toBe('#conteudo-principal');
    expect(fixture.nativeElement.querySelector('#conteudo-principal')).toBeTruthy();
  });

  it('mostra Sair quando autenticado e limpa a sessão ao clicar', async () => {
    await TestBed.configureTestingModule({
      imports: [PublicLayoutComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const session = TestBed.inject(SessionService);
    const csrf = TestBed.inject(CsrfService);
    session.status.set('authenticated');
    session.user.set({ id: 'u1', email: 'a@b.c', displayName: 'A', roles: [] });
    csrf.token.set('csrf-123');
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(PublicLayoutComponent);
    fixture.detectChanges();
    const button = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) => element.textContent?.trim() === 'Sair',
    ) as HTMLButtonElement;
    expect(button).toBeTruthy();
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    const logout = http.expectOne('/bff/logout');
    expect(logout.request.headers.get('X-CSRF-Token')).toBe('csrf-123');
    logout.flush({ loggedOut: 'true' });
    await fixture.whenStable();
    expect(session.status()).toBe('anonymous');
    http.verify();
  });
});
