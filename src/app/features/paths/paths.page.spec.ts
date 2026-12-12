import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { CreatorPathsPageComponent } from './creator-paths.page';
import { PathDetailPageComponent } from './path-detail.page';
import { PathsPageComponent } from './paths.page';

const PATH = {
  id: 'path-1',
  title: 'Trilha Angular',
  description: 'Do zero ao avançado.',
  ownerId: 'user-2',
  status: 'PUBLISHED',
  createdAt: '2026-12-11T00:00:00Z',
};

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('PathsPageComponent', () => {
  let http: HttpTestingController;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [PathsPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PathsPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
  });

  it('lista as trilhas publicadas', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/paths').flush([PATH]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Trilha Angular');
  });

  it('exibe erro quando as trilhas não carregam', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/paths').flush('erro', { status: 503, statusText: 'Unavailable' });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Falha na requisição (HTTP 503).',
    );
  });
});

describe('PathDetailPageComponent', () => {
  let http: HttpTestingController;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [PathDetailPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ pathId: 'path-1' }) } },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PathDetailPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
  });

  async function flushLoad(fixture: Awaited<ReturnType<typeof setup>>) {
    http.expectOne('/api/v1/paths/path-1').flush(PATH);
    await tick();
    http
      .expectOne('/api/v1/paths/path-1/courses')
      .flush([{ courseId: 'course-1', position: 0, prerequisiteCourseId: null }]);
    await tick();
    http.expectOne('/api/v1/paths/path-1/progress').flush({
      pathId: 'path-1',
      title: 'Trilha Angular',
      overallPercent: 50,
      courses: [
        {
          courseId: 'course-1',
          courseTitle: 'Angular do zero',
          enrolled: true,
          completed: false,
          progressPercent: 50,
        },
      ],
    });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('exibe cursos, pré-requisitos e progresso da trilha', async () => {
    const fixture = await setup();
    await flushLoad(fixture);
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('Trilha Angular');
    expect(content).toContain('Angular do zero');
    expect(content).toContain('Em andamento (50%)');
    expect(content).toContain('Progresso geral: 50%');
  });

  it('entrega projeto com URL https e valida o formato antes de enviar', async () => {
    const fixture = await setup();
    await flushLoad(fixture);
    const component = fixture.componentInstance;
    component.projectTitle = 'Meu portfólio';
    component.projectUrl = 'http://inseguro.example.com';
    await component.submitProject();
    expect(component.projectError()).toBe('A URL do portfólio precisa começar com https://.');
    http.expectNone('/api/v1/paths/path-1/projects');

    component.projectUrl = 'https://example.com/portfolio';
    const submitted = component.submitProject();
    const request = http.expectOne('/api/v1/paths/path-1/projects');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      title: 'Meu portfólio',
      portfolioUrl: 'https://example.com/portfolio',
    });
    request.flush({
      id: 'proj-1',
      pathId: 'path-1',
      userId: 'user-1',
      title: 'Meu portfólio',
      description: null,
      portfolioUrl: 'https://example.com/portfolio',
      status: 'SUBMITTED',
      feedback: null,
      submittedAt: '2026-12-11T10:00:00Z',
      reviewedAt: null,
    });
    await submitted;
    expect(component.projectTitle).toBe('');
  });

  it('exibe cursos mesmo quando o progresso falha', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/paths/path-1').flush(PATH);
    await tick();
    http
      .expectOne('/api/v1/paths/path-1/courses')
      .flush([{ courseId: 'course-1', position: 0, prerequisiteCourseId: null }]);
    await tick();
    http
      .expectOne('/api/v1/paths/path-1/progress')
      .flush('erro', { status: 500, statusText: 'Server Error' });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('Trilha Angular');
    expect(content).toContain('Progresso indisponível');
  });

  it('exibe erro quando a trilha não carrega', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/paths/path-1').flush('erro', {
      status: 404,
      statusText: 'Not Found',
    });
    await tick();
    http.expectOne('/api/v1/paths/path-1/courses').flush('erro', {
      status: 404,
      statusText: 'Not Found',
    });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Recurso não encontrado.');
  });

  it('mostra erro do servidor ao entregar projeto', async () => {
    const fixture = await setup();
    await flushLoad(fixture);
    const component = fixture.componentInstance;
    component.projectTitle = 'Meu portfólio';
    component.projectUrl = 'https://example.com/portfolio';
    const submitted = component.submitProject();
    http
      .expectOne('/api/v1/paths/path-1/projects')
      .flush({ title: 'Falha' }, { status: 409, statusText: 'Conflict' });
    await submitted;
    expect(component.projectError()).toBe('Falha');
  });

  it('mostra trilha sem cursos e curso concluído com pré-requisito', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/paths/path-1').flush(PATH);
    await tick();
    http.expectOne('/api/v1/paths/path-1/courses').flush([]);
    await tick();
    http.expectOne('/api/v1/paths/path-1/progress').flush({
      pathId: 'path-1',
      title: 'Trilha Angular',
      overallPercent: 0,
      courses: [],
    });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Esta trilha ainda não tem cursos.',
    );

    const second = fixture.componentInstance;
    expect(second.progressLabel('course-1')).toBe('Progresso indisponível');
    expect(second.progressTitle('course-1')).toBe('course-1');
  });

  it('marca curso concluído e valida título do projeto antes de enviar', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/paths/path-1').flush(PATH);
    await tick();
    http
      .expectOne('/api/v1/paths/path-1/courses')
      .flush([{ courseId: 'course-1', position: 0, prerequisiteCourseId: 'course-0' }]);
    await tick();
    http.expectOne('/api/v1/paths/path-1/progress').flush({
      pathId: 'path-1',
      title: 'Trilha Angular',
      overallPercent: 100,
      courses: [
        {
          courseId: 'course-1',
          courseTitle: 'Angular do zero',
          enrolled: true,
          completed: true,
          progressPercent: 100,
        },
      ],
    });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('Concluído');
    expect(content).toContain('após concluir o curso anterior');

    const component = fixture.componentInstance;
    component.projectTitle = '';
    component.projectUrl = 'https://example.com/portfolio';
    await component.submitProject();
    expect(component.projectError()).toBe('Título e URL do portfólio são obrigatórios.');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Título e URL do portfólio são obrigatórios.',
    );
    http.expectNone('/api/v1/paths/path-1/projects');

    component.projectTitle = 'Meu portfólio';
    fixture.detectChanges();
    const form = fixture.nativeElement.querySelector(
      'form[aria-label="Entrega de projeto"]',
    ) as HTMLFormElement;
    form.requestSubmit();
    const request = http.expectOne('/api/v1/paths/path-1/projects');
    expect(request.request.method).toBe('POST');
    request.flush({
      id: 'proj-1',
      pathId: 'path-1',
      userId: 'user-1',
      title: 'Meu portfólio',
      description: null,
      portfolioUrl: 'https://example.com/portfolio',
      status: 'SUBMITTED',
      feedback: null,
      submittedAt: '2026-12-11T10:00:00Z',
      reviewedAt: null,
    });
    await tick();
  });
});

describe('CreatorPathsPageComponent', () => {
  let http: HttpTestingController;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [CreatorPathsPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CreatorPathsPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
  });

  it('cria trilha como rascunho e publica', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/paths').flush([]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance;
    component.pathTitle = 'Trilha Angular';
    const created = component.createPath();
    const create = http.expectOne('/api/v1/creator/paths');
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual({ title: 'Trilha Angular' });
    create.flush({ ...PATH, status: 'DRAFT' });
    await created;
    expect(component.paths().length).toBe(1);

    const published = component.publishPath('path-1');
    const publish = http.expectOne('/api/v1/creator/paths/path-1/publish');
    expect(publish.request.method).toBe('POST');
    publish.flush(PATH);
    await published;
    expect(component.paths()[0]?.status).toBe('PUBLISHED');
  });

  it('adiciona curso com pré-requisito e dá feedback em projeto', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/paths').flush([{ ...PATH, status: 'DRAFT' }]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance;
    const selected = component.selectPath({ ...PATH, status: 'DRAFT' });
    http.expectOne('/api/v1/paths/path-1/courses').flush([]);
    await tick();
    http.expectOne('/api/v1/creator/paths/path-1/projects').flush([
      {
        id: 'proj-1',
        pathId: 'path-1',
        userId: 'user-1',
        title: 'Meu portfólio',
        description: null,
        portfolioUrl: 'https://example.com/portfolio',
        status: 'SUBMITTED',
        feedback: null,
        submittedAt: '2026-12-11T10:00:00Z',
        reviewedAt: null,
      },
    ]);
    await selected;

    component.newCourseId = 'course-2';
    component.newPrerequisiteId = 'course-1';
    const added = component.addCourse();
    const add = http.expectOne('/api/v1/creator/paths/path-1/courses');
    expect(add.request.body).toEqual({ courseId: 'course-2', prerequisiteCourseId: 'course-1' });
    add.flush({ courseId: 'course-2', position: 1, prerequisiteCourseId: 'course-1' });
    await added;
    expect(component.selectedCourses().length).toBe(1);

    component.setFeedbackDraft('proj-1', 'Ótimo trabalho.');
    const feedback = component.giveFeedback('proj-1');
    const fb = http.expectOne('/api/v1/creator/paths/path-1/projects/proj-1/feedback');
    expect(fb.request.body).toEqual({ feedback: 'Ótimo trabalho.' });
    fb.flush({
      id: 'proj-1',
      pathId: 'path-1',
      userId: 'user-1',
      title: 'Meu portfólio',
      description: null,
      portfolioUrl: 'https://example.com/portfolio',
      status: 'REVIEWED',
      feedback: 'Ótimo trabalho.',
      submittedAt: '2026-12-11T10:00:00Z',
      reviewedAt: '2026-12-11T11:00:00Z',
    });
    await feedback;
    expect(component.projects()[0]?.status).toBe('REVIEWED');
  });

  it('exibe erro quando as trilhas não carregam e valida a criação', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/paths').flush('erro', {
      status: 503,
      statusText: 'Unavailable',
    });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Falha na requisição (HTTP 503).',
    );

    const component = fixture.componentInstance;
    component.pathTitle = '';
    await component.createPath();
    expect(component.createError()).toBe('O título da trilha é obrigatório.');
    component.pathTitle = 'Trilha';
    const created = component.createPath();
    http
      .expectOne('/api/v1/creator/paths')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await created;
    expect(component.createError()).toBe('Falha');
  });

  it('mostra erro ao publicar, adicionar e remover curso', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/paths').flush([{ ...PATH, status: 'DRAFT' }]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance;

    const published = component.publishPath('path-1');
    http
      .expectOne('/api/v1/creator/paths/path-1/publish')
      .flush({ title: 'Falha' }, { status: 409, statusText: 'Conflict' });
    await published;
    expect(component.paths()[0]?.status).toBe('DRAFT');

    const selected = component.selectPath({ ...PATH, status: 'DRAFT' });
    http.expectOne('/api/v1/paths/path-1/courses').flush([]);
    await tick();
    http.expectOne('/api/v1/creator/paths/path-1/projects').flush([]);
    await selected;

    component.newCourseId = '';
    await component.addCourse();
    expect(component.courseError()).toBe('Informe o ID do curso.');
    component.newCourseId = 'course-1';
    const added = component.addCourse();
    http
      .expectOne('/api/v1/creator/paths/path-1/courses')
      .flush({ title: 'Falha' }, { status: 409, statusText: 'Conflict' });
    await added;
    expect(component.courseError()).toBe('Falha');

    const addedOk = component.addCourse();
    http
      .expectOne('/api/v1/creator/paths/path-1/courses')
      .flush({ courseId: 'course-1', position: 0, prerequisiteCourseId: null });
    await addedOk;
    const removed = component.removeCourse('course-1');
    http
      .expectOne('/api/v1/creator/paths/path-1/courses/course-1')
      .flush({ title: 'Falha' }, { status: 409, statusText: 'Conflict' });
    await removed;
    expect(component.selectedCourses().length).toBe(1);
  });

  it('exige feedback escrito e tolera falha ao listar cursos e projetos', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/paths').flush([{ ...PATH, status: 'DRAFT' }]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance;
    const selected = component.selectPath({ ...PATH, status: 'DRAFT' });
    http
      .expectOne('/api/v1/paths/path-1/courses')
      .flush('erro', { status: 500, statusText: 'Server Error' });
    await tick();
    http
      .expectOne('/api/v1/creator/paths/path-1/projects')
      .flush('erro', { status: 500, statusText: 'Server Error' });
    await selected;
    expect(component.projectsError()).toContain('HTTP 500');
    expect(component.courseError()).toContain('HTTP 500');

    await component.giveFeedback('proj-1');
    http.expectNone('/api/v1/creator/paths/path-1/projects/proj-1/feedback');
  });

  it('interage pelo DOM: publica, remove curso e envia feedback', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/paths').flush([{ ...PATH, status: 'DRAFT' }]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance;
    const selected = component.selectPath({ ...PATH, status: 'DRAFT' });
    http.expectOne('/api/v1/paths/path-1/courses').flush([
      { courseId: 'course-1', position: 0, prerequisiteCourseId: null },
      { courseId: 'course-2', position: 1, prerequisiteCourseId: 'course-1' },
    ]);
    await tick();
    http.expectOne('/api/v1/creator/paths/path-1/projects').flush([
      {
        id: 'proj-1',
        pathId: 'path-1',
        userId: 'user-1',
        title: 'Meu portfólio',
        description: null,
        portfolioUrl: 'https://example.com/portfolio',
        status: 'SUBMITTED',
        feedback: null,
        submittedAt: '2026-12-11T10:00:00Z',
        reviewedAt: null,
      },
    ]);
    await selected;
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('pré-requisito: course-1');
    expect(el.textContent).toContain('ver portfólio');

    const buttons = [...el.querySelectorAll('button')];
    const byText = (label: string) =>
      buttons.find((button) => button.textContent?.trim() === label) as HTMLButtonElement;
    byText('Remover').click();
    const remove = http.expectOne('/api/v1/creator/paths/path-1/courses/course-1');
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null);
    await tick();
    fixture.detectChanges();
    expect(component.selectedCourses().length).toBe(1);

    const input = el.querySelector('input[id="fb-proj-1"]') as HTMLInputElement;
    input.value = 'Ótimo trabalho.';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const form = el.querySelector('form[aria-label="Feedback do projeto"]') as HTMLFormElement;
    form.requestSubmit();
    const fb = http.expectOne('/api/v1/creator/paths/path-1/projects/proj-1/feedback');
    expect(fb.request.body).toEqual({ feedback: 'Ótimo trabalho.' });
    fb.flush({
      id: 'proj-1',
      pathId: 'path-1',
      userId: 'user-1',
      title: 'Meu portfólio',
      description: null,
      portfolioUrl: 'https://example.com/portfolio',
      status: 'REVIEWED',
      feedback: 'Ótimo trabalho.',
      submittedAt: '2026-12-11T10:00:00Z',
      reviewedAt: '2026-12-11T11:00:00Z',
    });
    await tick();
    fixture.detectChanges();
    expect(el.textContent).toContain('Feedback: Ótimo trabalho.');

    byText('Publicar').click();
    const publish = http.expectOne('/api/v1/creator/paths/path-1/publish');
    publish.flush({ ...PATH, status: 'PUBLISHED' });
    await tick();
    expect(component.paths()[0]?.status).toBe('PUBLISHED');
  });

  it('mostra estado vazio de projetos', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/paths').flush([{ ...PATH, status: 'DRAFT' }]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance;
    const selected = component.selectPath({ ...PATH, status: 'DRAFT' });
    http.expectOne('/api/v1/paths/path-1/courses').flush([]);
    await tick();
    http.expectOne('/api/v1/creator/paths/path-1/projects').flush([]);
    await selected;
    fixture.detectChanges();
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('Nenhum curso nesta trilha.');
    expect(content).toContain('Nenhuma entrega de projeto nesta trilha.');
  });

  it('envia o formulário de nova trilha pelo DOM', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/paths').flush([]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance;
    component.pathTitle = 'Trilha Angular';
    fixture.detectChanges();
    const form = fixture.nativeElement.querySelector(
      'form[aria-label="Nova trilha"]',
    ) as HTMLFormElement;
    form.requestSubmit();
    const request = http.expectOne('/api/v1/creator/paths');
    expect(request.request.method).toBe('POST');
    request.flush({ ...PATH, status: 'DRAFT' });
    await tick();
    expect(component.paths().length).toBe(1);
  });
});
