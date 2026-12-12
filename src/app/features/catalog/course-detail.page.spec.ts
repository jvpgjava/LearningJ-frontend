import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { SessionService } from '../../core/auth/session.service';
import { CourseDetailPageComponent } from './course-detail.page';

const DETAIL = {
  id: 'course-1',
  slug: 'angular-do-zero',
  title: 'Angular do zero',
  description: 'Aprenda Angular.',
  level: 'BEGINNER',
  workloadHours: 20,
  coverUrl: null,
  categorySlug: 'programacao',
  ownerId: 'user-1',
  status: 'PUBLISHED',
  version: 3,
  objectives: ['Criar componentes'],
  prerequisites: [],
  tags: [{ id: 'tag-1', slug: 'angular', name: 'Angular' }],
  modules: [
    {
      id: 'mod-1',
      title: 'Introdução',
      position: 0,
      version: 1,
      lessons: [
        {
          id: 'les-1',
          title: 'Boas-vindas',
          position: 0,
          kind: 'TEXT',
          version: 1,
          blocks: [{ id: 'blk-1', kind: 'TEXT', content: 'Olá.', position: 0 }],
        },
      ],
    },
  ],
  scheduledAt: null,
};

const ENROLLMENT = {
  userId: 'user-1',
  courseId: 'course-1',
  courseSlug: 'angular-do-zero',
  courseTitle: 'Angular do zero',
  status: 'ACTIVE',
  enrolledAt: '2026-12-11T00:00:00Z',
  completedAt: null,
  progressPercent: 0,
  lastLessonId: null,
};

describe('CourseDetailPageComponent', () => {
  let http: HttpTestingController;

  async function setup(authenticated: boolean) {
    await TestBed.configureTestingModule({
      imports: [CourseDetailPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ slug: 'angular-do-zero' }) } },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CourseDetailPageComponent);
    fixture.componentInstance.session.status.set(authenticated ? 'authenticated' : 'anonymous');
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
  });

  async function tick(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  function flushCategories() {
    http
      .expectOne('/api/v1/categories')
      .flush([{ id: 'cat-1', slug: 'programacao', name: 'Programação' }]);
  }

  async function flushCourse() {
    http.expectOne('/api/v1/courses/angular-do-zero').flush(DETAIL);
    await tick();
    flushCategories();
  }

  it('exibe o detalhe com objetivos, tags e conteúdo', async () => {
    const fixture = await setup(false);
    await flushCourse();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Angular do zero');
    expect(text).toContain('Criar componentes');
    expect(text).toContain('Angular');
    expect(text).toContain('Boas-vindas');
    expect(text).toContain('Entrar para se matricular');
    expect(text).toContain('Categoria: Programação');
  });

  it('mostra erro honesto quando o curso não existe', async () => {
    const fixture = await setup(false);
    http
      .expectOne('/api/v1/courses/angular-do-zero')
      .flush({ title: 'Não encontrado' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Não encontrado');
  });

  it('matricula o aluno autenticado e mostra continuar estudando', async () => {
    const fixture = await setup(true);
    await flushCourse();
    // A matrícula só é pedida após a resposta do curso.
    await tick();
    http.expectOne('/api/v1/me/enrollments').flush([]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Matricular-se gratuitamente',
    );
    const component = fixture.componentInstance;
    const enroll = component.enroll();
    const request = http.expectOne('/api/v1/courses/course-1/enrollments');
    expect(request.request.method).toBe('POST');
    request.flush(ENROLLMENT);
    await enroll;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Você está matriculado neste curso',
    );
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Continuar estudando');
  });

  it('mostra matrícula existente e permite cancelar', async () => {
    const fixture = await setup(true);
    await flushCourse();
    await tick();
    http.expectOne('/api/v1/me/enrollments').flush([ENROLLMENT]);
    await tick();
    http.expectOne('/api/v1/courses/course-1/materials').flush([]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Você está matriculado neste curso',
    );
    const component = fixture.componentInstance;
    const cancel = component.cancelEnrollment();
    http.expectOne('/api/v1/courses/course-1/enrollments').flush(null);
    await cancel;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Matricular-se gratuitamente',
    );
  });

  it('retoma na primeira aula quando não há última aula registrada', async () => {
    const fixture = await setup(true);
    await flushCourse();
    await tick();
    http.expectOne('/api/v1/me/enrollments').flush([ENROLLMENT]);
    await tick();
    http.expectOne('/api/v1/courses/course-1/materials').flush([]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const link = fixture.nativeElement.querySelector(
      'a[href="/app/estudar/angular-do-zero/les-1"]',
    ) as HTMLAnchorElement | null;
    expect(link).not.toBeNull();
    expect(link?.textContent).toContain('Continuar estudando');
  });

  it('mantém o botão de matrícula quando a matrícula falha', async () => {
    const fixture = await setup(true);
    await flushCourse();
    await tick();
    http.expectOne('/api/v1/me/enrollments').flush([]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const enroll = component.enroll();
    http
      .expectOne('/api/v1/courses/course-1/enrollments')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await enroll;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Matricular-se gratuitamente',
    );
  });

  it('lista os materiais validados do curso para o aluno matriculado', async () => {
    const fixture = await setup(true);
    await flushCourse();
    await tick();
    http.expectOne('/api/v1/me/enrollments').flush([ENROLLMENT]);
    await tick();
    http.expectOne('/api/v1/courses/course-1/materials').flush([
      {
        id: 'mat-1',
        courseId: 'course-1',
        fileName: 'apostila.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 12345,
        status: 'VALIDATED',
        license: null,
        indexEligible: true,
      },
    ]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Materiais validados');
    expect(text).toContain('apostila.pdf');
  });

  it('mantém a matrícula quando o cancelamento falha', async () => {
    const fixture = await setup(true);
    await flushCourse();
    await tick();
    http.expectOne('/api/v1/me/enrollments').flush([ENROLLMENT]);
    await tick();
    http.expectOne('/api/v1/courses/course-1/materials').flush([]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const cancel = component.cancelEnrollment();
    http
      .expectOne('/api/v1/courses/course-1/enrollments')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await cancel;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Você está matriculado neste curso',
    );
  });

  it('exibe capa e pré-requisitos quando existem', async () => {
    const fixture = await setup(false);
    http.expectOne('/api/v1/courses/angular-do-zero').flush({
      ...DETAIL,
      coverUrl: 'https://cdn.exemplo.com/capa.png',
      prerequisites: ['Java básico'],
    });
    await tick();
    flushCategories();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(img).not.toBeNull();
    expect(img.getAttribute('src')).toBe('https://cdn.exemplo.com/capa.png');
    expect(img.getAttribute('alt')).toBe('Capa do curso Angular do zero');
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Pré-requisitos');
    expect(text).toContain('Java básico');
    expect(text).not.toContain('curso(s)');
    expect(text).toContain('Categoria: Programação');
    expect(text).not.toContain('programacao');
  });

  it('resolve título de pré-requisito por id pelo catálogo existente', async () => {
    const fixture = await setup(false);
    const prerequisiteId = '11111111-2222-3333-4444-555555555555';
    http
      .expectOne('/api/v1/courses/angular-do-zero')
      .flush({ ...DETAIL, prerequisites: [prerequisiteId] });
    await tick();
    flushCategories();
    http
      .expectOne((request) => request.url === '/api/v1/courses')
      .flush({
        items: [{ ...DETAIL, id: prerequisiteId, slug: 'java-basico', title: 'Java básico' }],
        total: 1,
        page: 0,
        size: 100,
      });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Java básico');
    expect(text).not.toContain(prerequisiteId);
  });

  it('vai para o login pelo botão quando anônimo', async () => {
    const fixture = await setup(false);
    await flushCourse();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const session = TestBed.inject(SessionService);
    const loginSpy = vi.spyOn(session, 'login').mockImplementation(() => undefined);
    const button = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) => element.textContent?.trim() === 'Entrar para se matricular',
    ) as HTMLButtonElement;
    button.click();
    expect(loginSpy).toHaveBeenCalledWith('/cursos/angular-do-zero');
    loginSpy.mockRestore();
  });

  it('mostra erro de matrícula e tenta de novo pelo botão', async () => {
    const fixture = await setup(true);
    await flushCourse();
    await tick();
    http
      .expectOne('/api/v1/me/enrollments')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Falha');
    const button = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) => element.textContent?.trim() === 'Tentar novamente',
    ) as HTMLButtonElement;
    button.click();
    http.expectOne('/api/v1/me/enrollments').flush([]);
    await tick();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Matricular-se gratuitamente',
    );
  });

  it('mostra link de meus cursos quando não há aula para retomar', async () => {
    const fixture = await setup(true);
    http.expectOne('/api/v1/courses/angular-do-zero').flush({ ...DETAIL, modules: [] });
    await tick();
    flushCategories();
    await tick();
    http.expectOne('/api/v1/me/enrollments').flush([ENROLLMENT]);
    await tick();
    http.expectOne('/api/v1/courses/course-1/materials').flush([]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Você está matriculado neste curso',
    );
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Meus cursos');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Continuar estudando');
  });

  it('retoma na primeira aula mesmo com módulo vazio no início', async () => {
    const fixture = await setup(true);
    http.expectOne('/api/v1/courses/angular-do-zero').flush({
      ...DETAIL,
      modules: [
        { id: 'mod-0', title: 'Vazio', position: 0, version: 1, lessons: [] },
        ...DETAIL.modules,
      ],
    });
    await tick();
    flushCategories();
    http.expectOne('/api/v1/me/enrollments').flush([ENROLLMENT]);
    await tick();
    http.expectOne('/api/v1/courses/course-1/materials').flush([]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const link = fixture.nativeElement.querySelector(
      'a[href="/app/estudar/angular-do-zero/les-1"]',
    ) as HTMLAnchorElement | null;
    expect(link).not.toBeNull();
  });

  it('matricula e cancela pelos botões do template', async () => {
    const fixture = await setup(true);
    await flushCourse();
    await tick();
    http.expectOne('/api/v1/me/enrollments').flush([]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const findButton = (label: string) =>
      [...fixture.nativeElement.querySelectorAll('button')].find(
        (element: HTMLButtonElement) => element.textContent?.trim() === label,
      ) as HTMLButtonElement;
    findButton('Matricular-se gratuitamente').click();
    http.expectOne('/api/v1/courses/course-1/enrollments').flush(ENROLLMENT);
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Você está matriculado neste curso',
    );
    findButton('Cancelar matrícula').click();
    http.expectOne('/api/v1/courses/course-1/enrollments').flush(null);
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Matricular-se gratuitamente',
    );
  });
});

describe('CourseDetailPageComponent sem slug na rota', () => {
  it('mostra erro quando não há slug do curso na rota', async () => {
    await TestBed.configureTestingModule({
      imports: [CourseDetailPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({}) } },
        },
      ],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CourseDetailPageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Curso não encontrado.');
    http.verify();
  });
});
