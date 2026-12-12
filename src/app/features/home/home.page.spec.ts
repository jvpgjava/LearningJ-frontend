import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HomePageComponent } from './home.page';

describe('HomePageComponent', () => {
  it('mostra hero com busca e cursos reais do catálogo', async () => {
    await TestBed.configureTestingModule({
      imports: [HomePageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(HomePageComponent);
    fixture.detectChanges();

    const courses = http.expectOne((req) => req.url === '/api/v1/courses');
    courses.flush({
      items: [
        {
          id: 'c1',
          slug: 'angular-do-zero',
          title: 'Angular do zero',
          description: 'Componentes e signals.',
          level: 'BEGINNER',
          workloadHours: 20,
          coverUrl: null,
          ownerId: 'u1',
          status: 'PUBLISHED',
          version: 1,
        },
      ],
      total: 1,
      page: 0,
      size: 8,
    });
    await fixture.whenStable();
    http
      .expectOne('/api/v1/categories')
      .flush([{ id: 'cat1', slug: 'programacao', name: 'Programação' }]);
    await fixture.whenStable();
    http.expectOne((req) => req.url === '/api/v1/articles').flush({ items: [], nextCursor: null });
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Aprenda de graça, sem paywall');
    expect(text).toContain('Cursos em destaque');
    expect(text).toContain('Angular do zero');
    expect(text).toContain('Programação');
    expect(fixture.nativeElement.querySelector('#busca-home')).toBeTruthy();
    http.verify();
  });
});
