import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CatalogPageComponent } from './catalog.page';

const SUMMARY = {
  id: 'course-1',
  slug: 'angular-do-zero',
  title: 'Angular do zero',
  description: 'Aprenda Angular.',
  level: 'BEGINNER',
  workloadHours: 20,
  coverUrl: null,
  ownerId: 'user-1',
  status: 'PUBLISHED',
  version: 3,
};

describe('CatalogPageComponent', () => {
  let http: HttpTestingController;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [CatalogPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CatalogPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
  });

  async function tick(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  async function flushInitial() {
    http.expectOne('/api/v1/categories').flush([]);
    // loadFilters é sequencial: as tags só são pedidas após a resposta.
    await tick();
    http.expectOne('/api/v1/tags').flush([]);
    http
      .expectOne((req) => req.url === '/api/v1/courses')
      .flush({ items: [SUMMARY], total: 1, page: 0, size: 20 });
  }

  it('lista os cursos publicados com nível e carga horária', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Angular do zero');
    expect(text).toContain('Iniciante');
    expect(text).toContain('20h');
    expect(text).toContain('1 curso(s) publicado(s).');
  });

  it('mostra erro honesto e permite tentar de novo quando o catálogo falha', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/categories').error(new ProgressEvent('error'));
    await tick();
    http.expectOne('/api/v1/tags').error(new ProgressEvent('error'));
    http
      .expectOne((req) => req.url === '/api/v1/courses')
      .flush({ title: 'Indisponível' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Indisponível');
    expect(text).toContain('Tentar novamente');
    const retry = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) => element.textContent?.trim() === 'Tentar novamente',
    ) as HTMLButtonElement;
    retry.click();
    http
      .expectOne((req) => req.url === '/api/v1/courses')
      .flush({ items: [SUMMARY], total: 1, page: 0, size: 20 });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Angular do zero');
  });

  it('mostra estado vazio quando não há cursos', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/categories').flush([]);
    await tick();
    http.expectOne('/api/v1/tags').flush([]);
    http
      .expectOne((req) => req.url === '/api/v1/courses')
      .flush({ items: [], total: 0, page: 0, size: 20 });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Nenhum curso publicado encontrado',
    );
  });

  it('busca com filtros e paginação', async () => {
    const fixture = await setup();
    http
      .expectOne('/api/v1/categories')
      .flush([{ id: 'cat-1', slug: 'programacao', name: 'Programação' }]);
    await tick();
    http.expectOne('/api/v1/tags').flush([{ id: 'tag-1', slug: 'angular', name: 'Angular' }]);
    http
      .expectOne((req) => req.url === '/api/v1/courses')
      .flush({ items: [], total: 0, page: 0, size: 20 });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.query = 'angular';
    component.category = 'programacao';
    component.sort = 'title';
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
    const request = http.expectOne(
      (req) =>
        req.url === '/api/v1/courses' &&
        req.params.get('query') === 'angular' &&
        req.params.get('category') === 'programacao' &&
        req.params.get('sort') === 'title' &&
        req.params.get('page') === '0',
    );
    request.flush({ items: [SUMMARY], total: 1, page: 0, size: 20 });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Angular do zero');
  });

  it('avança para a próxima página de resultados', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.total.set(45);
    fixture.detectChanges();
    component.changePage(1);
    const request = http.expectOne(
      (req) => req.url === '/api/v1/courses' && req.params.get('page') === '1',
    );
    request.flush({ items: [SUMMARY], total: 45, page: 1, size: 20 });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(component.page()).toBe(1);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Página 2');
    // Página negativa é ignorada sem emitir HTTP.
    component.changePage(-1);
    expect(component.page()).toBe(1);
    http.expectNone((req) => req.url === '/api/v1/courses' && req.params.get('page') === '-1');
  });

  it('navega pelas páginas pelos botões do template', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.total.set(45);
    fixture.detectChanges();
    const findButton = (label: string) =>
      [...fixture.nativeElement.querySelectorAll('button')].find(
        (element: HTMLButtonElement) => element.textContent?.trim() === label,
      ) as HTMLButtonElement;
    findButton('Próxima').click();
    const next = http.expectOne(
      (req) => req.url === '/api/v1/courses' && req.params.get('page') === '1',
    );
    next.flush({ items: [SUMMARY], total: 45, page: 1, size: 20 });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(component.page()).toBe(1);
    findButton('Anterior').click();
    const prev = http.expectOne(
      (req) => req.url === '/api/v1/courses' && req.params.get('page') === '0',
    );
    prev.flush({ items: [SUMMARY], total: 45, page: 0, size: 20 });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(component.page()).toBe(0);
  });
});
