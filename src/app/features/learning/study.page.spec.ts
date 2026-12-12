import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { ToastService } from '../../core/toast/toast.service';
import { StudyPageComponent } from './study.page';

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
  objectives: [],
  prerequisites: [],
  tags: [],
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
          blocks: [
            { id: 'blk-1', kind: 'TEXT', content: 'Bem-vindo ao curso.', position: 0 },
            { id: 'blk-2', kind: 'CODE', content: 'console.log("oi");', position: 1 },
          ],
        },
        {
          id: 'les-2',
          title: 'Primeiro componente',
          position: 1,
          kind: 'TEXT',
          version: 1,
          blocks: [{ id: 'blk-3', kind: 'TEXT', content: 'Vamos criar.', position: 0 }],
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

const PROGRESS = {
  userId: 'user-1',
  lessonId: 'les-1',
  courseId: 'course-1',
  positionSeconds: 0,
  completed: false,
  updatedAt: '2026-12-11T00:00:00Z',
};

describe('StudyPageComponent', () => {
  let http: HttpTestingController;

  async function setup(lessonId = 'les-1', slug: string | null = 'angular-do-zero') {
    await TestBed.configureTestingModule({
      imports: [StudyPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap(
                slug ? { curso: slug, aula: lessonId } : { aula: lessonId },
              ),
            },
          },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(StudyPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    for (const pending of http.match((request) => request.url.startsWith('/api/v1/ai/'))) {
      pending.flush(
        pending.request.url.includes('/usage')
          ? {
              periodStart: '2026-12-11T00:00:00Z',
              periodEnd: '2026-12-12T00:00:00Z',
              requestsUsed: 0,
              requestBudget: 50,
              tokensUsed: 0,
              tokenBudget: 10000,
              estimatedCostMicros: 0,
              provider: 'offline-extractive',
              model: 'none',
              fallback: true,
            }
          : [],
      );
    }
    http.verify();
  });

  async function tick(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  async function flushInitial(lessonId = 'les-1', detail = DETAIL, progress = PROGRESS) {
    http.expectOne('/api/v1/courses/angular-do-zero').flush(detail);
    await tick();
    http.expectOne('/api/v1/me/enrollments').flush([ENROLLMENT]);
    await tick();
    http.expectOne(`/api/v1/lessons/${lessonId}/progress`).flush(progress);
    await tick();
    http.expectOne('/api/v1/me/notes').flush([]);
    await tick();
    http.expectOne('/api/v1/me/bookmarks').flush([]);
  }

  it('exibe a aula com blocos de texto e código e navegação', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Boas-vindas');
    expect(text).toContain('Bem-vindo ao curso.');
    expect(text).toContain('console.log("oi");');
    expect(text).toContain('Próxima aula: Primeiro componente');
    expect(text).toContain('Marcar aula como concluída');
  });

  it('marca a aula como concluída com PUT idempotente', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const complete = component.completeLesson();
    const request = http.expectOne('/api/v1/lessons/les-1/progress');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ positionSeconds: 0, completed: true });
    request.flush({ ...PROGRESS, completed: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/v1/me/enrollments').flush([ENROLLMENT]);
    await complete;
    fixture.detectChanges();
    expect(component.progress()?.completed).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Aula concluída');
  });

  it('cria, edita e exclui anotações da aula', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.newNoteContent = 'Revisar diretivas.';
    const create = component.onCreateNote(new SubmitEvent('submit', { cancelable: true }));
    const createRequest = http.expectOne('/api/v1/me/notes');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual({
      lessonId: 'les-1',
      content: 'Revisar diretivas.',
    });
    createRequest.flush({
      id: 'note-1',
      lessonId: 'les-1',
      content: 'Revisar diretivas.',
      createdAt: '2026-12-11T00:00:00Z',
      updatedAt: '2026-12-11T00:00:00Z',
    });
    await create;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Revisar diretivas.');

    component.startNoteEdit({
      id: 'note-1',
      lessonId: 'les-1',
      content: 'Revisar diretivas.',
      createdAt: '2026-12-11T00:00:00Z',
      updatedAt: '2026-12-11T00:00:00Z',
    });
    component.editingNoteContent = 'Revisar diretivas e pipes.';
    const save = component.saveNote('note-1');
    const updateRequest = http.expectOne('/api/v1/me/notes/note-1');
    expect(updateRequest.request.method).toBe('PATCH');
    expect(updateRequest.request.body).toEqual({ content: 'Revisar diretivas e pipes.' });
    updateRequest.flush({
      id: 'note-1',
      lessonId: 'les-1',
      content: 'Revisar diretivas e pipes.',
      createdAt: '2026-12-11T00:00:00Z',
      updatedAt: '2026-12-11T01:00:00Z',
    });
    await save;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Revisar diretivas e pipes.',
    );

    const remove = component.deleteNote('note-1');
    http.expectOne('/api/v1/me/notes/note-1').flush(null);
    await remove;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Nenhuma anotação nesta aula.',
    );
  });

  it('favorita e desfavorita a aula', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(component.isBookmarked()).toBe(false);
    const add = component.toggleBookmark();
    http.expectOne('/api/v1/me/bookmarks').flush(null);
    await add;
    expect(component.isBookmarked()).toBe(true);
    const remove = component.toggleBookmark();
    http.expectOne('/api/v1/me/bookmarks/les-1').flush(null);
    await remove;
    expect(component.isBookmarked()).toBe(false);
  });

  it('matricula o aluno e carrega o progresso da aula', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/courses/angular-do-zero').flush(DETAIL);
    await tick();
    http.expectOne('/api/v1/me/enrollments').flush([]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const enroll = component.enroll();
    const request = http.expectOne('/api/v1/courses/course-1/enrollments');
    expect(request.request.method).toBe('POST');
    request.flush(ENROLLMENT);
    await tick();
    http.expectOne('/api/v1/lessons/les-1/progress').flush(PROGRESS);
    await tick();
    http.expectOne('/api/v1/me/notes').flush([]);
    await tick();
    http.expectOne('/api/v1/me/bookmarks').flush([]);
    await enroll;
    fixture.detectChanges();
    expect(component.enrollment()).not.toBeNull();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Marcar aula como concluída',
    );
  });

  it('exibe aula anterior quando existe e trata progresso ausente como aula nova', async () => {
    const fixture = await setup('les-2');
    http.expectOne('/api/v1/courses/angular-do-zero').flush(DETAIL);
    await tick();
    http.expectOne('/api/v1/me/enrollments').flush([ENROLLMENT]);
    await tick();
    http
      .expectOne('/api/v1/lessons/les-2/progress')
      .flush({ title: 'Sem progresso' }, { status: 404, statusText: 'Not Found' });
    await tick();
    http.expectOne('/api/v1/me/notes').flush([]);
    await tick();
    http.expectOne('/api/v1/me/bookmarks').flush([]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Aula anterior: Boas-vindas');
    expect(text).toContain('Marcar aula como concluída');
    expect(fixture.componentInstance.progress()).toBeNull();
  });

  it('renderiza bloco de vídeo como link externo seguro', async () => {
    const fixture = await setup();
    const detailWithVideo = {
      ...DETAIL,
      modules: [
        {
          ...DETAIL.modules[0],
          lessons: [
            {
              ...DETAIL.modules[0].lessons[0],
              blocks: [
                {
                  id: 'blk-9',
                  kind: 'VIDEO',
                  content: 'https://videos.exemplo.com/aula.mp4',
                  position: 0,
                },
              ],
            },
            DETAIL.modules[0].lessons[1],
          ],
        },
      ],
    };
    await flushInitial('les-1', detailWithVideo);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const link = fixture.nativeElement.querySelector(
      'a[href="https://videos.exemplo.com/aula.mp4"]',
    );
    expect(link).not.toBeNull();
    expect(link.getAttribute('rel')).toBe('noopener');
  });

  it('mantém a aula não concluída quando o PUT de progresso falha', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const complete = component.completeLesson();
    http
      .expectOne('/api/v1/lessons/les-1/progress')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await complete;
    expect(component.progress()?.completed).toBe(false);
  });

  it('rejeita anotação maior que 5000 caracteres antes de qualquer HTTP', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.newNoteContent = 'x'.repeat(5001);
    await component.onCreateNote(new SubmitEvent('submit', { cancelable: true }));
    http.expectNone('/api/v1/me/notes');
    expect(TestBed.inject(ToastService).toasts()).toContainEqual(
      expect.objectContaining({ message: 'A anotação tem no máximo 5000 caracteres.' }),
    );
  });

  it('mantém o favorito quando o backend falha', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const toggle = component.toggleBookmark();
    http
      .expectOne('/api/v1/me/bookmarks')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await toggle;
    expect(component.isBookmarked()).toBe(false);
  });

  it('marca a aula e favorita pelos botões do template', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;

    const completeButton = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) => element.textContent?.trim() === 'Marcar aula como concluída',
    ) as HTMLButtonElement;
    completeButton.click();
    const complete = http.expectOne('/api/v1/lessons/les-1/progress');
    complete.flush({ ...PROGRESS, completed: true });
    await tick();
    http.expectOne('/api/v1/me/enrollments').flush([ENROLLMENT]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(component.progress()?.completed).toBe(true);

    const bookmarkButton = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) => element.textContent?.trim() === 'Favoritar esta aula',
    ) as HTMLButtonElement;
    bookmarkButton.click();
    http.expectOne('/api/v1/me/bookmarks').flush(null);
    await fixture.whenStable();
    expect(component.isBookmarked()).toBe(true);
  });

  it('edita e salva a anotação pelos botões e cancela a edição', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/courses/angular-do-zero').flush(DETAIL);
    await tick();
    http.expectOne('/api/v1/me/enrollments').flush([ENROLLMENT]);
    await tick();
    http.expectOne('/api/v1/lessons/les-1/progress').flush(PROGRESS);
    await tick();
    http.expectOne('/api/v1/me/notes').flush([
      {
        id: 'note-1',
        lessonId: 'les-1',
        content: 'Revisar diretivas.',
        createdAt: '2026-12-11T00:00:00Z',
        updatedAt: '2026-12-11T00:00:00Z',
      },
    ]);
    await tick();
    http.expectOne('/api/v1/me/bookmarks').flush([]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const findButton = (label: string) =>
      [...fixture.nativeElement.querySelectorAll('button')].find(
        (element: HTMLButtonElement) => element.textContent?.trim() === label,
      ) as HTMLButtonElement;

    findButton('Editar').click();
    fixture.detectChanges();
    findButton('Cancelar').click();
    fixture.detectChanges();
    expect(component.editingNoteId()).toBeNull();

    findButton('Editar').click();
    fixture.detectChanges();
    const textarea = fixture.nativeElement.querySelector(
      'li textarea.field-textarea',
    ) as HTMLTextAreaElement;
    textarea.value = 'Revisar diretivas e pipes.';
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    findButton('Salvar').click();
    const update = http.expectOne('/api/v1/me/notes/note-1');
    expect(update.request.body).toEqual({ content: 'Revisar diretivas e pipes.' });
    update.flush({
      id: 'note-1',
      lessonId: 'les-1',
      content: 'Revisar diretivas e pipes.',
      createdAt: '2026-12-11T00:00:00Z',
      updatedAt: '2026-12-11T01:00:00Z',
    });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Revisar diretivas e pipes.',
    );
  });

  it('mostra erro quando faltam parâmetros na rota', async () => {
    const fixture = await setup('les-1', null);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Aula não encontrada.');
    http.expectNone('/api/v1/courses/angular-do-zero');
  });

  it('mostra erro honesto quando o curso não carrega', async () => {
    const fixture = await setup();
    http
      .expectOne('/api/v1/courses/angular-do-zero')
      .flush({ title: 'Não encontrado' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Não encontrado');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Voltar a meus cursos');
    // Sem aula carregada, as ações não emitem HTTP.
    const component = fixture.componentInstance;
    await component.completeLesson();
    await component.toggleBookmark();
    await component.enroll();
    http.expectNone('/api/v1/lessons/les-1/progress');
    http.expectNone('/api/v1/me/bookmarks');
  });

  it('mostra erro quando a aula não existe no curso', async () => {
    const fixture = await setup('les-99');
    http.expectOne('/api/v1/courses/angular-do-zero').flush(DETAIL);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Aula não encontrada neste curso.',
    );
  });

  it('mostra erro de matrícula, notas e favoritos quando o backend falha', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/courses/angular-do-zero').flush(DETAIL);
    await tick();
    http
      .expectOne('/api/v1/me/enrollments')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance.enrollmentError()).toContain('Falha');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Falha');
  });

  it('mostra aula sem blocos e erros de notas e favoritos', async () => {
    const fixture = await setup();
    const detailNoBlocks = {
      ...DETAIL,
      modules: [
        {
          ...DETAIL.modules[0],
          lessons: [{ ...DETAIL.modules[0].lessons[0], blocks: [] }, DETAIL.modules[0].lessons[1]],
        },
      ],
    };
    http.expectOne('/api/v1/courses/angular-do-zero').flush(detailNoBlocks);
    await tick();
    http.expectOne('/api/v1/me/enrollments').flush([ENROLLMENT]);
    await tick();
    http.expectOne('/api/v1/lessons/les-1/progress').flush(PROGRESS);
    await tick();
    http
      .expectOne('/api/v1/me/notes')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await tick();
    http
      .expectOne('/api/v1/me/bookmarks')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Esta aula ainda não tem blocos de conteúdo.');
    expect(fixture.componentInstance.notesError()).toContain('Falha');
    expect(fixture.componentInstance.bookmarksError()).toContain('Falha');
  });

  it('mostra erro de progresso não-404 e valida anotações inválidas', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/courses/angular-do-zero').flush(DETAIL);
    await tick();
    http.expectOne('/api/v1/me/enrollments').flush([ENROLLMENT]);
    await tick();
    http
      .expectOne('/api/v1/lessons/les-1/progress')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await tick();
    http.expectOne('/api/v1/me/notes').flush([]);
    await tick();
    http.expectOne('/api/v1/me/bookmarks').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(component.progress()).toBeNull();
    expect(TestBed.inject(ToastService).toasts()).toContainEqual(
      expect.objectContaining({ message: 'Falha' }),
    );

    component.newNoteContent = '   ';
    await component.onCreateNote(new SubmitEvent('submit', { cancelable: true }));
    http.expectNone('/api/v1/me/notes');

    component.startNoteEdit({
      id: 'note-1',
      lessonId: 'les-1',
      content: 'Rascunho.',
      createdAt: '2026-12-11T00:00:00Z',
      updatedAt: '2026-12-11T00:00:00Z',
    });
    component.editingNoteContent = '   ';
    await component.saveNote('note-1');
    http.expectNone('/api/v1/me/notes/note-1');
  });

  it('mantém a anotação quando a exclusão falha e a matrícula quando ela falha', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/courses/angular-do-zero').flush(DETAIL);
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
    expect(component.enrollment()).toBeNull();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Você não está matriculado neste curso.',
    );

    component.notes.set([
      {
        id: 'note-1',
        lessonId: 'les-1',
        content: 'Manter.',
        createdAt: '2026-12-11T00:00:00Z',
        updatedAt: '2026-12-11T00:00:00Z',
      },
    ]);
    const remove = component.deleteNote('note-1');
    http
      .expectOne('/api/v1/me/notes/note-1')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await remove;
    expect(component.notes()).toHaveLength(1);
  });
});
