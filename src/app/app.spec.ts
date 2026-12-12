import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  it('cria a aplicação, renderiza a página inicial e restaura a sessão', async () => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    TestBed.inject(Router).initialNavigation();
    await fixture.whenStable();
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Aprenda de graça');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/bff/session').flush({ authenticated: false, user: null });
    await new Promise((resolve) => setTimeout(resolve, 0));
    http
      .expectOne((req) => req.url.startsWith('/api/v1/themes/active'))
      .error(new ProgressEvent('error'));
    http.verify();
  });
});
