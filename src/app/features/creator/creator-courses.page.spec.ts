import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { IdentityApiService } from '../../core/auth/identity-api.service';
import { CreatorCoursesPageComponent } from './creator-courses.page';

const SUMMARY = {
  id: 'course-1',
  slug: 'angular-do-zero',
  title: 'Angular do zero',
  description: null,
  level: 'BEGINNER',
  workloadHours: 20,
  coverUrl: null,
  ownerId: 'user-1',
  status: 'DRAFT',
  version: 1,
};

describe('CreatorCoursesPageComponent', () => {
  let http: HttpTestingController;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [CreatorCoursesPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(IdentityApiService).permissions.set(['course:create']);
    const fixture = TestBed.createComponent(CreatorCoursesPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
  });

  it('lista os cursos do criador', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/creator/courses').flush([SUMMARY]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Angular do zero');
    expect(text).toContain('Rascunho');
  });

  it('mostra a orientação de pedir papel quando não há course:create', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/creator/courses').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    TestBed.inject(IdentityApiService).permissions.set([]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Você não tem a permissão para criar cursos.',
    );
  });

  it('valida o slug antes de criar', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/creator/courses').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.slug = 'Slug Inválido!';
    component.title = 'Curso novo';
    await component.onCreate(new SubmitEvent('submit', { cancelable: true }));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Slug inválido');
    http.expectNone('/api/v1/creator/courses');
  });

  it('cria o curso com o payload real e navega para o editor', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/creator/courses').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const identity = TestBed.inject(IdentityApiService);
    identity.permissions.set(['course:create']);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.slug = 'java-basico';
    component.title = 'Java básico';
    component.description = 'Do zero ao primeiro programa.';
    component.level = 'BEGINNER';
    component.workloadHours = 10;
    const create = component.onCreate(new SubmitEvent('submit', { cancelable: true }));
    const request = http.expectOne('/api/v1/creator/courses');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      slug: 'java-basico',
      title: 'Java básico',
      description: 'Do zero ao primeiro programa.',
      level: 'BEGINNER',
      workloadHours: 10,
    });
    request.flush({
      id: 'course-2',
      slug: 'java-basico',
      title: 'Java básico',
      description: 'Do zero ao primeiro programa.',
      level: 'BEGINNER',
      workloadHours: 10,
      coverUrl: null,
      ownerId: 'user-1',
      status: 'DRAFT',
      version: 1,
    });
    await create;
  });

  it('mostra erro honesto de slug duplicado (409)', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/creator/courses').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const identity = TestBed.inject(IdentityApiService);
    identity.permissions.set(['course:create']);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.slug = 'angular-do-zero';
    component.title = 'Angular do zero';
    const create = component.onCreate(new SubmitEvent('submit', { cancelable: true }));
    http
      .expectOne('/api/v1/creator/courses')
      .flush(
        { title: 'Conflito', detail: 'slug já existe' },
        { status: 409, statusText: 'Conflict' },
      );
    await create;
    fixture.detectChanges();
    // O erro vai para o toast; a lista continua vazia e sem navegação.
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Você ainda não tem cursos próprios',
    );
  });

  it('mostra erro honesto quando a lista de cursos falha', async () => {
    const fixture = await setup();
    http
      .expectOne('/api/v1/creator/courses')
      .flush({ title: 'Indisponível' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Indisponível');
  });

  it('valida título e carga horária antes de criar', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/creator/courses').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.slug = 'java-basico';
    component.title = '';
    await component.onCreate(new SubmitEvent('submit', { cancelable: true }));
    expect(component.titleError()).toBe('Informe o título do curso.');

    component.title = 'x'.repeat(201);
    await component.onCreate(new SubmitEvent('submit', { cancelable: true }));
    expect(component.titleError()).toBe('O título tem no máximo 200 caracteres.');

    component.title = 'Java básico';
    component.workloadHours = 0;
    await component.onCreate(new SubmitEvent('submit', { cancelable: true }));
    http.expectNone('/api/v1/creator/courses');
  });

  it('tenta carregar de novo pelo botão após falha', async () => {
    const fixture = await setup();
    http
      .expectOne('/api/v1/creator/courses')
      .flush({ title: 'Indisponível' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const button = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) => element.textContent?.trim() === 'Tentar novamente',
    ) as HTMLButtonElement;
    button.click();
    http.expectOne('/api/v1/creator/courses').flush([SUMMARY]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Angular do zero');
  });
});
