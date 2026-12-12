import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { IdentityApiService } from '../../core/auth/identity-api.service';
import type { CourseDetail } from '../education/data-access/education.models';
import { CourseEditorPageComponent } from './course-editor.page';

const DETAIL: CourseDetail = {
  id: 'course-1',
  slug: 'angular-do-zero',
  title: 'Angular do zero',
  description: 'Aprenda Angular.',
  level: 'BEGINNER',
  workloadHours: 20,
  coverUrl: null,
  categorySlug: 'programacao',
  ownerId: 'user-1',
  status: 'DRAFT',
  version: 1,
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

const DETAIL2: CourseDetail = {
  ...DETAIL,
  modules: [
    {
      ...DETAIL.modules[0],
      lessons: [
        {
          ...DETAIL.modules[0].lessons[0],
          blocks: [
            DETAIL.modules[0].lessons[0].blocks[0],
            { id: 'blk-2', kind: 'CODE', content: 'x();', position: 1 },
          ],
        },
        {
          id: 'les-2',
          title: 'Primeiro componente',
          position: 1,
          kind: 'TEXT',
          version: 1,
          blocks: [],
        },
      ],
    },
    {
      id: 'mod-2',
      title: 'Componentes',
      position: 1,
      version: 1,
      lessons: [],
    },
  ],
};

const MATERIAL = {
  id: 'mat-1',
  courseId: 'course-1',
  fileName: 'aula.pdf',
  sizeBytes: 3,
  mimeType: 'application/pdf',
  license: null,
  indexEligible: false,
  status: 'QUARANTINED',
  createdAt: '2026-12-11T00:00:00Z',
};

const UPLOAD_URL = 'https://storage.example/x?token=123.abc';

const METRICS = {
  courseId: 'course-1',
  enrollments: 0,
  activeEnrollments: 0,
  completions: 0,
  averageProgressPercent: 0,
  lessons: 1,
  materialsValidated: 0,
  materialsQuarantined: 0,
};

describe('CourseEditorPageComponent', () => {
  let http: HttpTestingController;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [CourseEditorPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: 'course-1' }) } },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CourseEditorPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    for (const pending of http.match((request) =>
      /^\/api\/v1\/materials\/[^/]+\/index-status$/.test(request.url),
    )) {
      pending.flush({
        materialId: 'mat-1',
        courseId: 'course-1',
        revision: null,
        state: 'NOT_INDEXED',
        jobStatus: null,
        attempt: null,
        failureCode: null,
        chunkCount: 0,
        modelVersion: null,
        updatedAt: null,
      });
    }
    http.verify();
  });

  async function tick(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  const SECTIONS = {
    collaborators: [] as unknown[],
    materials: [] as unknown[],
    metrics: METRICS,
    indexStatus: [] as unknown[],
    revisions: [] as unknown[],
  };

  async function flushSections(sections = SECTIONS): Promise<void> {
    http.expectOne('/api/v1/creator/courses/course-1/collaborators').flush(sections.collaborators);
    http.expectOne('/api/v1/creator/courses/course-1/materials').flush(sections.materials);
    http.expectOne('/api/v1/creator/courses/course-1/metrics').flush(sections.metrics);
    http.expectOne('/api/v1/creator/courses/course-1/index-status').flush(sections.indexStatus);
    http.expectOne('/api/v1/creator/courses/course-1/revisions').flush(sections.revisions);
  }

  async function flushInitial(detail: typeof DETAIL = DETAIL, sections = SECTIONS) {
    http.expectOne('/api/v1/creator/courses/course-1').flush(detail);
    await tick();
    await flushSections(sections);
  }

  /** Recarrega o curso após uma ação que chama loadCourse(). */
  async function flushReload(detail: typeof DETAIL = DETAIL, sections = SECTIONS) {
    await tick();
    http.expectOne('/api/v1/creator/courses/course-1').flush(detail);
    await tick();
    await flushSections(sections);
  }

  /** O SHA-256 é assíncrono: o POST de upload só é emitido após sua resolução. */
  async function waitForUploadRequest(): Promise<TestRequest> {
    for (let i = 0; i < 100; i++) {
      const pending = http.match('/api/v1/materials/uploads');
      if (pending.length > 0) {
        return pending[0];
      }
      await tick();
    }
    return http.expectOne('/api/v1/materials/uploads');
  }

  it('carrega o curso com módulos, aulas e blocos', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Editar curso: Angular do zero');
    expect(text).toContain('Rascunho');
    // Títulos de módulo e aula vivem em <input [value]>: não aparecem no textContent.
    const inputValues = [...fixture.nativeElement.querySelectorAll('input')]
      .map((element: HTMLInputElement) => element.value)
      .join('\n');
    expect(inputValues).toContain('Introdução');
    expect(inputValues).toContain('Boas-vindas');
    expect(text).toContain('Olá.');
    expect(text).toContain('Enviar para revisão');
  });

  it('autosave com conflito (409) mostra o estado de conflito', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.title = 'Angular do zero!';
    const save = component.saveCourseFields();
    const request = http.expectOne('/api/v1/creator/courses/course-1');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({
      title: 'Angular do zero!',
      description: 'Aprenda Angular.',
      level: 'BEGINNER',
      workloadHours: 20,
      coverUrl: undefined,
      tagSlugs: ['angular'],
      objectives: ['Criar componentes'],
      categorySlug: 'programacao',
      prerequisiteIds: [],
      expectedVersion: 1,
    });
    request.flush(
      { title: 'Conflito', detail: 'versão divergente' },
      { status: 409, statusText: 'Conflict' },
    );
    await save;
    fixture.detectChanges();
    expect(component.saveState()).toBe('conflict');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Outra edição foi salva antes da sua',
    );
  });

  it('dispara o autosave após alteração com debounce', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.title = 'Angular do zero!';
    component.queueAutosave();
    await new Promise((resolve) => setTimeout(resolve, 1300));
    const request = http.expectOne('/api/v1/creator/courses/course-1');
    expect(request.request.method).toBe('PATCH');
    request.flush({ ...DETAIL, title: 'Angular do zero!', version: 2 });
    await fixture.whenStable();
    expect(component.saveState()).toBe('saved');
  }, 10000);

  it('envia o curso para revisão (DRAFT → IN_REVIEW)', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const submit = component.submitReview();
    const request = http.expectOne('/api/v1/creator/courses/course-1/submit-review');
    expect(request.request.method).toBe('POST');
    request.flush({ ...DETAIL, status: 'IN_REVIEW', version: 2 });
    await submit;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Em revisão');
  });

  it('rejeição sem parecer é bloqueada no cliente', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.reviewComment = '   ';
    await component.rejectCourse();
    fixture.detectChanges();
    expect(component.reviewError()).toBe('A rejeição exige um parecer.');
    http.expectNone('/api/v1/creator/courses/course-1/review');
  });

  it('cria um módulo novo', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.newModuleTitle = 'Componentes';
    const create = component.onCreateModule(new SubmitEvent('submit', { cancelable: true }));
    const request = http.expectOne('/api/v1/creator/courses/course-1/modules');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ title: 'Componentes' });
    request.flush({
      id: 'mod-2',
      courseId: 'course-1',
      title: 'Componentes',
      position: 1,
      version: 1,
    });
    // O reload após criar dispara as cargas de novo.
    await flushReload({ ...DETAIL, version: 2 });
    await create;
  });

  it('rejeita arquivo com MIME fora da allowlist antes de qualquer HTTP', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const file = new File(['x'], 'malware.exe', { type: 'application/x-msdownload' });
    const input = fixture.nativeElement.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const form = input.closest('form') as HTMLFormElement;
    form.dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Tipo de arquivo não permitido',
    );
    http.expectNone('/api/v1/materials/uploads');
  });

  it('salva os campos do curso e atualiza a versão', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.title = 'Angular do zero!';
    const save = component.saveCourseFields();
    const request = http.expectOne('/api/v1/creator/courses/course-1');
    expect(request.request.method).toBe('PATCH');
    request.flush({ ...DETAIL, title: 'Angular do zero!', version: 2 });
    await save;
    expect(component.saveState()).toBe('saved');
    expect(component.course()?.version).toBe(2);
  });

  it('não salva com título vazio e não emite HTTP', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.title = '   ';
    await component.saveCourseFields();
    expect(component.saveState()).toBe('error');
    http.expectNone('/api/v1/creator/courses/course-1');
  });

  it('marca erro de salvamento quando o backend falha sem conflito', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.title = 'Angular do zero!';
    const save = component.saveCourseFields();
    http
      .expectOne('/api/v1/creator/courses/course-1')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await save;
    expect(component.saveState()).toBe('error');
  });

  it('mostra erro honesto quando o curso não carrega', async () => {
    const fixture = await setup();
    http
      .expectOne('/api/v1/creator/courses/course-1')
      .flush({ title: 'Não encontrado' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Não encontrado');
  });

  it('bloqueia edição quando o curso está publicado', async () => {
    const fixture = await setup();
    await flushInitial({ ...DETAIL, status: 'PUBLISHED', version: 3 });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('não pode mais ser editado neste estado');
    expect(text).toContain('Arquivar curso');
    expect(text).not.toContain('Enviar para revisão');
  });

  it('renomeia, move e exclui módulos', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const module = DETAIL.modules[0];

    const rename = component.renameModule('mod-1', {
      target: { value: 'Introdução!' },
    } as unknown as Event);
    const renameRequest = http.expectOne('/api/v1/creator/courses/course-1/modules/mod-1');
    expect(renameRequest.request.method).toBe('PATCH');
    expect(renameRequest.request.body).toEqual({
      title: 'Introdução!',
      position: 0,
      expectedVersion: 1,
    });
    renameRequest.flush({ ...module, title: 'Introdução!', version: 2 });
    await flushReload();
    await rename;

    const move = component.moveModule(module, 1);
    const moveRequest = http.expectOne('/api/v1/creator/courses/course-1/modules/mod-1');
    expect(moveRequest.request.body).toEqual({
      title: 'Introdução',
      position: 1,
      expectedVersion: 1,
    });
    moveRequest.flush({ ...module, position: 1, version: 2 });
    await flushReload();
    await move;

    const remove = component.deleteModule('mod-1');
    http.expectOne('/api/v1/creator/courses/course-1/modules/mod-1').flush(null);
    await flushReload();
    await remove;
  });

  it('gerencia aulas: cria, renomeia, muda tipo, move e exclui', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const lesson = DETAIL.modules[0].lessons[0];

    component.newLessonTitle['mod-1'] = 'Segundo passo';
    component.newLessonKind['mod-1'] = 'VIDEO';
    const create = component.onCreateLesson(
      new SubmitEvent('submit', { cancelable: true }),
      'mod-1',
    );
    const createRequest = http.expectOne('/api/v1/creator/courses/course-1/modules/mod-1/lessons');
    expect(createRequest.request.body).toEqual({ title: 'Segundo passo', kind: 'VIDEO' });
    createRequest.flush({
      id: 'les-2',
      moduleId: 'mod-1',
      title: 'Segundo passo',
      position: 1,
      kind: 'VIDEO',
      version: 1,
    });
    await flushReload();
    await create;

    const rename = component.renameLesson('mod-1', lesson, {
      target: { value: 'Boas-vindas!' },
    } as unknown as Event);
    const renameRequest = http.expectOne(
      '/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1',
    );
    expect(renameRequest.request.body).toEqual({
      title: 'Boas-vindas!',
      position: 0,
      kind: 'TEXT',
      expectedVersion: 1,
    });
    renameRequest.flush({ ...lesson, title: 'Boas-vindas!', version: 2 });
    await flushReload();
    await rename;

    const changeKind = component.changeLessonKind('mod-1', lesson, {
      target: { value: 'CODE' },
    } as unknown as Event);
    const kindRequest = http.expectOne(
      '/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1',
    );
    expect(kindRequest.request.body).toEqual({
      title: 'Boas-vindas',
      position: 0,
      kind: 'CODE',
      expectedVersion: 1,
    });
    kindRequest.flush({ ...lesson, kind: 'CODE', version: 2 });
    await flushReload();
    await changeKind;

    const move = component.moveLesson('mod-1', lesson, 1);
    const moveRequest = http.expectOne(
      '/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1',
    );
    expect(moveRequest.request.body).toEqual({
      title: 'Boas-vindas',
      position: 1,
      kind: 'TEXT',
      expectedVersion: 1,
    });
    moveRequest.flush({ ...lesson, position: 1, version: 2 });
    await flushReload();
    await move;

    const remove = component.deleteLesson('mod-1', 'les-1');
    http.expectOne('/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1').flush(null);
    await flushReload();
    await remove;
  });

  it('gerencia blocos: cria, edita, move e exclui', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const block = DETAIL.modules[0].lessons[0].blocks[0];

    component.newBlockContent['les-1'] = 'Novo conteúdo.';
    component.newBlockKind['les-1'] = 'CODE';
    const create = component.onCreateBlock(
      new SubmitEvent('submit', { cancelable: true }),
      'mod-1',
      'les-1',
    );
    const createRequest = http.expectOne(
      '/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1/blocks',
    );
    expect(createRequest.request.body).toEqual({ kind: 'CODE', content: 'Novo conteúdo.' });
    createRequest.flush({
      id: 'blk-2',
      lessonId: 'les-1',
      kind: 'CODE',
      content: 'Novo conteúdo.',
      position: 1,
    });
    await flushReload();
    await create;

    component.startBlockEdit(block);
    expect(component.editingBlockId()).toBe('blk-1');
    component.editingBlockContent = 'Olá, mundo.';
    const save = component.saveBlock('mod-1', 'les-1', block);
    const saveRequest = http.expectOne(
      '/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1/blocks/blk-1',
    );
    expect(saveRequest.request.body).toEqual({
      kind: 'TEXT',
      content: 'Olá, mundo.',
      position: 0,
    });
    saveRequest.flush({ ...block, content: 'Olá, mundo.' });
    await flushReload();
    await save;
    expect(component.editingBlockId()).toBeNull();

    const move = component.moveBlock('mod-1', 'les-1', block, 1);
    const moveRequest = http.expectOne(
      '/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1/blocks/blk-1',
    );
    expect(moveRequest.request.body).toEqual({ kind: 'TEXT', content: 'Olá.', position: 1 });
    moveRequest.flush({ ...block, position: 1 });
    await flushReload();
    await move;

    const remove = component.deleteBlock('mod-1', 'les-1', 'blk-1');
    http
      .expectOne('/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1/blocks/blk-1')
      .flush(null);
    await flushReload();
    await remove;
  });

  it('aprova e rejeita com parecer no fluxo de revisão', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.reviewComment = 'Conteúdo aprovado.';
    const approve = component.approveCourse();
    const approveRequest = http.expectOne('/api/v1/creator/courses/course-1/review');
    expect(approveRequest.request.body).toEqual({
      decision: 'APPROVE',
      comment: 'Conteúdo aprovado.',
    });
    approveRequest.flush({
      id: 'rev-1',
      courseId: 'course-1',
      reviewerId: 'user-2',
      decision: 'APPROVE',
      comment: 'Conteúdo aprovado.',
      createdAt: '2026-12-11T00:00:00Z',
    });
    await flushReload({ ...DETAIL, status: 'APPROVED', version: 2 });
    await approve;

    component.reviewComment = 'Falta cobrir testes.';
    const reject = component.rejectCourse();
    const rejectRequest = http.expectOne('/api/v1/creator/courses/course-1/review');
    expect(rejectRequest.request.body).toEqual({
      decision: 'REJECT',
      comment: 'Falta cobrir testes.',
    });
    rejectRequest.flush({
      id: 'rev-2',
      courseId: 'course-1',
      reviewerId: 'user-2',
      decision: 'REJECT',
      comment: 'Falta cobrir testes.',
      createdAt: '2026-12-11T01:00:00Z',
    });
    await flushReload({ ...DETAIL, status: 'DRAFT', version: 3 });
    await reject;
  });

  it('publica e arquiva o curso', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;

    const publish = component.publishCourse();
    http.expectOne('/api/v1/creator/courses/course-1/publish').flush({
      ...DETAIL,
      status: 'PUBLISHED',
      version: 2,
    });
    await publish;
    expect(component.course()?.status).toBe('PUBLISHED');

    const archive = component.archiveCourse();
    http.expectOne('/api/v1/creator/courses/course-1/archive').flush({
      ...DETAIL,
      status: 'ARCHIVED',
      version: 3,
    });
    await archive;
    expect(component.course()?.status).toBe('ARCHIVED');
  });

  it('agenda a publicação e rejeita data passada', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.scheduleAt = '2000-01-01T10:00';
    await component.onSchedule(new SubmitEvent('submit', { cancelable: true }));
    expect(component.scheduleError()).toBe('A data de publicação precisa ser futura.');
    http.expectNone('/api/v1/creator/courses/course-1/schedule');

    component.scheduleAt = '2999-01-01T10:00';
    const schedule = component.onSchedule(new SubmitEvent('submit', { cancelable: true }));
    const request = http.expectOne('/api/v1/creator/courses/course-1/schedule');
    expect(request.request.body).toEqual({ publishAt: '2999-01-01T10:00:00.000Z' });
    request.flush({ ...DETAIL, status: 'APPROVED', version: 2 });
    await flushReload({ ...DETAIL, status: 'APPROVED', version: 2 });
    await schedule;
  });

  it('gerencia colaboradores: adiciona, alterna permissão e remove', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const collaborator = {
      courseId: 'course-1',
      userId: 'user-2',
      canEdit: true,
      canPublish: false,
    };

    component.newCollaboratorId = 'user-2';
    const add = component.onAddCollaborator(new SubmitEvent('submit', { cancelable: true }));
    const addRequest = http.expectOne('/api/v1/creator/courses/course-1/collaborators');
    expect(addRequest.request.body).toEqual({
      userId: 'user-2',
      canEdit: true,
      canPublish: false,
    });
    addRequest.flush(collaborator);
    await add;
    expect(component.collaborators()).toHaveLength(1);

    const toggle = component.toggleCollaborator(collaborator, 'canPublish');
    const toggleRequest = http.expectOne('/api/v1/creator/courses/course-1/collaborators/user-2');
    expect(toggleRequest.request.body).toEqual({ canPublish: true });
    toggleRequest.flush({ ...collaborator, canPublish: true });
    await toggle;
    expect(component.collaborators()[0].canPublish).toBe(true);

    const remove = component.removeCollaborator('user-2');
    http.expectOne('/api/v1/creator/courses/course-1/collaborators/user-2').flush(null);
    await remove;
    expect(component.collaborators()).toHaveLength(0);
  });

  it('restaura uma revisão como rascunho', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const restore = component.restoreRevision(1);
    http.expectOne('/api/v1/creator/courses/course-1/revisions/1/restore').flush({
      ...DETAIL,
      status: 'DRAFT',
      version: 4,
    });
    await flushReload({ ...DETAIL, status: 'DRAFT', version: 4 });
    await restore;
    expect(component.course()?.status).toBe('DRAFT');
  });

  it('exibe e oculta a prévia privada', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const show = component.togglePreview();
    http.expectOne('/api/v1/creator/courses/course-1/preview').flush(DETAIL);
    await show;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Prévia privada');
    await component.togglePreview();
    expect(component.preview()).toBeNull();
  });

  it('revoga material e baixa material validado', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.materials.set([{ ...MATERIAL, status: 'VALIDATED' }]);

    const revoke = component.revokeMaterial('mat-1');
    http.expectOne('/api/v1/materials/mat-1/revoke').flush({ ...MATERIAL, status: 'REVOKED' });
    await tick();
    http
      .expectOne('/api/v1/creator/courses/course-1/materials')
      .flush([{ ...MATERIAL, status: 'REVOKED' }]);
    await revoke;
    expect(component.materials()[0].status).toBe('REVOKED');

    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const download = component.downloadMaterial('mat-1');
    http.expectOne('/api/v1/materials/mat-1/download').flush({
      downloadUrl: '/api/v1/materials/mat-1/file?token=123.abc',
      expiresAt: '2026-12-11T00:15:00Z',
    });
    await download;
    expect(openSpy).toHaveBeenCalledWith(
      '/api/v1/materials/mat-1/file?token=123.abc',
      '_blank',
      'noopener',
    );
    openSpy.mockRestore();
  });

  it('faz upload completo de material válido', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const file = new File(['abc'], 'aula.pdf', { type: 'application/pdf' });
    const input = fixture.nativeElement.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const form = input.closest('form') as HTMLFormElement;
    form.dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
    const initiate = await waitForUploadRequest();
    initiate.flush({
      materialId: 'mat-1',
      storageKey: 'courses/course-1/materials/mat-1/aula.pdf',
      uploadUrl: UPLOAD_URL,
      expiresAt: '2026-12-11T00:30:00Z',
    });
    const put = http.expectOne(UPLOAD_URL);
    expect(put.request.method).toBe('PUT');
    put.flush(null);
    const complete = http.expectOne('/api/v1/materials/mat-1/complete');
    expect(complete.request.body).toEqual({
      checksumSha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
      sizeBytes: 3,
    });
    complete.flush(MATERIAL);
    await tick();
    http.expectOne('/api/v1/creator/courses/course-1/materials').flush([MATERIAL]);
    await tick();
    http.expectOne('/api/v1/creator/courses/course-1/index-status').flush([]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('aula.pdf');
  });

  it('rejeita arquivo maior que 512 MiB antes de qualquer HTTP', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const file = new File(['x'], 'grande.pdf', { type: 'application/pdf' });
    Object.defineProperty(file, 'size', { value: 600 * 1024 * 1024 });
    const input = fixture.nativeElement.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const form = input.closest('form') as HTMLFormElement;
    form.dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('entre 1 byte e 512 MiB');
    http.expectNone('/api/v1/materials/uploads');
  });

  /** Clica no botão cujo texto exato é o informado (o n-ésimo, quando há vários). */
  function clickButton(
    fixture: ReturnType<typeof TestBed.createComponent>,
    label: string,
    index = 0,
  ) {
    const buttons = [...fixture.nativeElement.querySelectorAll('button')].filter(
      (element: HTMLButtonElement) => element.textContent?.trim() === label,
    ) as HTMLButtonElement[];
    expect(buttons.length, `botão "${label}" não encontrado`).toBeGreaterThan(index);
    buttons[index].click();
  }

  it('aprova o curso pelo botão de revisão em IN_REVIEW', async () => {
    const fixture = await setup();
    TestBed.inject(IdentityApiService).permissions.set(['creator:review']);
    await flushInitial({ ...DETAIL, status: 'IN_REVIEW', version: 2 });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.reviewComment = 'Aprovado pelo botão.';
    clickButton(fixture, 'Aprovar');
    const request = http.expectOne('/api/v1/creator/courses/course-1/review');
    expect(request.request.body).toEqual({
      decision: 'APPROVE',
      comment: 'Aprovado pelo botão.',
    });
    request.flush({
      id: 'rev-1',
      courseId: 'course-1',
      reviewerId: 'user-2',
      decision: 'APPROVE',
      comment: 'Aprovado pelo botão.',
      createdAt: '2026-12-11T00:00:00Z',
    });
    await flushReload({ ...DETAIL, status: 'APPROVED', version: 3 });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Publicar agora');
  });

  it('publica pelo botão e arquiva pelo botão em PUBLISHED', async () => {
    const fixture = await setup();
    await flushInitial({ ...DETAIL, status: 'APPROVED', version: 2 });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    clickButton(fixture, 'Publicar agora');
    http.expectOne('/api/v1/creator/courses/course-1/publish').flush({
      ...DETAIL,
      status: 'PUBLISHED',
      version: 3,
    });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Arquivar curso');
    clickButton(fixture, 'Arquivar curso');
    http.expectOne('/api/v1/creator/courses/course-1/archive').flush({
      ...DETAIL,
      status: 'ARCHIVED',
      version: 4,
    });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Arquivado');
  });

  it('envia para revisão pelo botão em DRAFT', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    clickButton(fixture, 'Enviar para revisão');
    http.expectOne('/api/v1/creator/courses/course-1/submit-review').flush({
      ...DETAIL,
      status: 'IN_REVIEW',
      version: 2,
    });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Em revisão');
  });

  it('executa ações de módulos, aulas e blocos pelos botões do editor', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    // Descer o módulo (o botão existe mesmo com um só módulo).
    clickButton(fixture, 'Descer');
    const moveModule = http.expectOne('/api/v1/creator/courses/course-1/modules/mod-1');
    moveModule.flush({ ...DETAIL.modules[0], position: 1, version: 2 });
    await flushReload();
    await fixture.whenStable();
    fixture.detectChanges();

    // Excluir aula pelo botão.
    clickButton(fixture, 'Excluir aula');
    http.expectOne('/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1').flush(null);
    await flushReload();
    await fixture.whenStable();
    fixture.detectChanges();

    // Editar bloco pelo botão e cancelar a edição.
    clickButton(fixture, 'Editar');
    fixture.detectChanges();
    expect(fixture.componentInstance.editingBlockId()).toBe('blk-1');
    clickButton(fixture, 'Cancelar');
    fixture.detectChanges();
    expect(fixture.componentInstance.editingBlockId()).toBeNull();
  });

  it('gerencia colaboradores, materiais e revisões pelos botões', async () => {
    const fixture = await setup();
    const collaborator = {
      courseId: 'course-1',
      userId: 'user-2',
      canEdit: true,
      canPublish: false,
    };
    const revision = {
      version: 1,
      courseId: 'course-1',
      title: 'Angular do zero',
      description: 'Aprenda Angular.',
      level: 'BEGINNER',
      workloadHours: 20,
      status: 'DRAFT',
      createdAt: '2026-12-11T00:00:00Z',
    };
    await flushInitial(DETAIL, {
      collaborators: [collaborator],
      materials: [{ ...MATERIAL, status: 'VALIDATED', license: 'CC-BY' }],
      metrics: METRICS,
      indexStatus: [{ materialId: 'mat-1', status: 'INDEXED' }],
      revisions: [revision],
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('user-2');
    expect(text).toContain('aula.pdf');
    expect(text).toContain('CC-BY');

    clickButton(fixture, 'Permitir publicação');
    const toggle = http.expectOne('/api/v1/creator/courses/course-1/collaborators/user-2');
    toggle.flush({ ...collaborator, canPublish: true });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Retirar publicação');

    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    clickButton(fixture, 'Baixar');
    http.expectOne('/api/v1/materials/mat-1/download').flush({
      downloadUrl: '/api/v1/materials/mat-1/file?token=123.abc',
      expiresAt: '2026-12-11T00:15:00Z',
    });
    await fixture.whenStable();
    expect(openSpy).toHaveBeenCalledWith(
      '/api/v1/materials/mat-1/file?token=123.abc',
      '_blank',
      'noopener',
    );
    openSpy.mockRestore();

    clickButton(fixture, 'Remover');
    http.expectOne('/api/v1/creator/courses/course-1/collaborators/user-2').flush(null);
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('user-2');

    clickButton(fixture, 'Restaurar como rascunho');
    http.expectOne('/api/v1/creator/courses/course-1/revisions/1/restore').flush({
      ...DETAIL,
      status: 'DRAFT',
      version: 4,
    });
    await flushReload();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('move, renomeia e muda o tipo pelos controles com dois módulos', async () => {
    const fixture = await setup();
    await flushInitial(DETAIL2);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    // Subir o segundo módulo (último "Subir": os controles dos módulos vêm
    // depois das aulas e blocos aninhados no DOM).
    clickButton(fixture, 'Subir', 5);
    const moveModule = http.expectOne('/api/v1/creator/courses/course-1/modules/mod-2');
    expect(moveModule.request.body).toEqual({
      title: 'Componentes',
      position: 0,
      expectedVersion: 1,
    });
    moveModule.flush({ ...DETAIL2.modules[1], position: 0, version: 2 });
    await flushReload(DETAIL2);
    await fixture.whenStable();
    fixture.detectChanges();

    // Renomear o módulo pelo input (evento change do template).
    const moduleInput = fixture.nativeElement.querySelector(
      'input[aria-label="Título do módulo Introdução"]',
    ) as HTMLInputElement;
    moduleInput.value = 'Introdução ao Angular';
    moduleInput.dispatchEvent(new Event('change'));
    const rename = http.expectOne('/api/v1/creator/courses/course-1/modules/mod-1');
    expect(rename.request.body).toEqual({
      title: 'Introdução ao Angular',
      position: 0,
      expectedVersion: 1,
    });
    rename.flush({ ...DETAIL2.modules[0], title: 'Introdução ao Angular', version: 2 });
    await flushReload(DETAIL2);
    await fixture.whenStable();
    fixture.detectChanges();

    // Mudar o tipo da aula pelo select (evento change do template).
    const kindSelect = fixture.nativeElement.querySelector(
      'select[aria-label="Tipo da aula Boas-vindas"]',
    ) as HTMLSelectElement;
    kindSelect.value = 'VIDEO';
    kindSelect.dispatchEvent(new Event('change'));
    const kind = http.expectOne('/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1');
    expect(kind.request.body).toEqual({
      title: 'Boas-vindas',
      position: 0,
      kind: 'VIDEO',
      expectedVersion: 1,
    });
    kind.flush({ ...DETAIL2.modules[0].lessons[0], kind: 'VIDEO', version: 2 });
    await flushReload(DETAIL2);
    await fixture.whenStable();
    fixture.detectChanges();

    // Subir a segunda aula e o segundo bloco.
    clickButton(fixture, 'Subir', 4);
    const moveLesson = http.expectOne(
      '/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-2',
    );
    expect(moveLesson.request.body).toEqual({
      title: 'Primeiro componente',
      position: 0,
      kind: 'TEXT',
      expectedVersion: 1,
    });
    moveLesson.flush({ ...DETAIL2.modules[0].lessons[1], position: 0, version: 2 });
    await flushReload(DETAIL2);
    await fixture.whenStable();
    fixture.detectChanges();

    clickButton(fixture, 'Subir', 3);
    const moveBlock = http.expectOne(
      '/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1/blocks/blk-2',
    );
    expect(moveBlock.request.body).toEqual({ kind: 'CODE', content: 'x();', position: 0 });
    moveBlock.flush({ ...DETAIL2.modules[0].lessons[0].blocks[1], position: 0 });
    await flushReload(DETAIL2);
    await fixture.whenStable();
    fixture.detectChanges();

    // Excluir o bloco pelo botão.
    clickButton(fixture, 'Excluir', 0);
    http
      .expectOne('/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1/blocks/blk-1')
      .flush(null);
    await flushReload(DETAIL2);
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('ignora ações inválidas sem emitir HTTP', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const module = DETAIL.modules[0];
    const lesson = module.lessons[0];
    const block = lesson.blocks[0];

    await component.renameModule('mod-1', { target: { value: 'Introdução' } } as unknown as Event);
    await component.renameLesson('mod-1', lesson, {
      target: { value: 'Boas-vindas' },
    } as unknown as Event);
    await component.changeLessonKind('mod-1', lesson, {
      target: { value: 'TEXT' },
    } as unknown as Event);
    await component.moveModule(module, -1);
    await component.moveLesson('mod-1', lesson, -1);
    await component.moveBlock('mod-1', 'les-1', block, -1);
    component.newModuleTitle = '   ';
    await component.onCreateModule(new SubmitEvent('submit', { cancelable: true }));
    component.newLessonTitle['mod-1'] = '   ';
    await component.onCreateLesson(new SubmitEvent('submit', { cancelable: true }), 'mod-1');
    component.newBlockContent['les-1'] = '   ';
    await component.onCreateBlock(
      new SubmitEvent('submit', { cancelable: true }),
      'mod-1',
      'les-1',
    );
    component.startBlockEdit(block);
    component.editingBlockContent = '   ';
    await component.saveBlock('mod-1', 'les-1', block);
    component.description = 'x'.repeat(2001);
    await component.saveCourseFields();
    component.description = 'Aprenda Angular.';
    component.workloadHours = 0;
    await component.saveCourseFields();
    component.workloadHours = 20;
    component.title = 'x'.repeat(201);
    await component.saveCourseFields();
    http.expectNone('/api/v1/creator/courses/course-1/modules');
    http.expectNone('/api/v1/creator/courses/course-1');
  });

  it('restaura o valor do campo quando a renomeação falha', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const input = { value: 'Introdução!' } as unknown as HTMLInputElement;
    const rename = component.renameModule('mod-1', { target: input } as unknown as Event);
    http
      .expectOne('/api/v1/creator/courses/course-1/modules/mod-1')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await rename;
    expect(input.value).toBe('Introdução');
  });

  it('mostra erros de exclusão, criação e colaboração sem quebrar', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;

    const deleteModule = component.deleteModule('mod-1');
    http
      .expectOne('/api/v1/creator/courses/course-1/modules/mod-1')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await deleteModule;

    component.newModuleTitle = 'Componentes';
    const createModule = component.onCreateModule(new SubmitEvent('submit', { cancelable: true }));
    http
      .expectOne('/api/v1/creator/courses/course-1/modules')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await createModule;

    component.collaborators.set([
      { courseId: 'course-1', userId: 'user-2', canEdit: true, canPublish: false },
    ]);
    const toggle = component.toggleCollaborator(component.collaborators()[0], 'canEdit');
    http
      .expectOne('/api/v1/creator/courses/course-1/collaborators/user-2')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await toggle;
    expect(component.collaborators()[0].canEdit).toBe(true);

    const revoke = component.revokeMaterial('mat-1');
    http
      .expectOne('/api/v1/materials/mat-1/revoke')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await revoke;

    const restore = component.restoreRevision(1);
    http
      .expectOne('/api/v1/creator/courses/course-1/revisions/1/restore')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await restore;
  });

  it('mostra erro de cada seção quando o backend falha', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/creator/courses/course-1').flush(DETAIL);
    await tick();
    http
      .expectOne('/api/v1/creator/courses/course-1/collaborators')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    http
      .expectOne('/api/v1/creator/courses/course-1/materials')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    http
      .expectOne('/api/v1/creator/courses/course-1/metrics')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    http
      .expectOne('/api/v1/creator/courses/course-1/index-status')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    http
      .expectOne('/api/v1/creator/courses/course-1/revisions')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Falha');
    expect(fixture.componentInstance.collaboratorsError()).not.toBeNull();
    expect(fixture.componentInstance.materialsError()).not.toBeNull();
    expect(fixture.componentInstance.metricsError()).not.toBeNull();
    expect(fixture.componentInstance.indexStatusError()).not.toBeNull();
    expect(fixture.componentInstance.revisionsError()).not.toBeNull();
  });

  it('formata tamanhos de material em KB e MB', async () => {
    const fixture = await setup();
    await flushInitial(DETAIL, {
      ...SECTIONS,
      materials: [
        { ...MATERIAL, id: 'mat-1', fileName: 'pequeno.pdf', sizeBytes: 2048, status: 'VALIDATED' },
        {
          ...MATERIAL,
          id: 'mat-2',
          fileName: 'grande.mp4',
          sizeBytes: 3 * 1024 * 1024,
          status: 'QUARANTINED',
        },
      ],
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('2.0 KB');
    expect(text).toContain('3.0 MB');
    expect(text).toContain('Validado');
    expect(text).toContain('Em quarentena');
  });

  it('submete os formulários de revisão e agendamento pelo template', async () => {
    const fixture = await setup();
    TestBed.inject(IdentityApiService).permissions.set(['creator:review']);
    await flushInitial({ ...DETAIL, status: 'IN_REVIEW', version: 2 });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const reviewForm = (
      fixture.nativeElement.querySelector('#revisao-parecer') as HTMLElement
    ).closest('form') as HTMLFormElement;
    reviewForm.dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
    await fixture.whenStable();
    http.expectNone('/api/v1/creator/courses/course-1/review');
    expect(fixture.componentInstance.reviewComment).toBe('');
  });

  it('recarrega após conflito e tenta salvar de novo após falha', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.title = 'Angular do zero!';
    const save = component.saveCourseFields();
    http
      .expectOne('/api/v1/creator/courses/course-1')
      .flush({ title: 'Conflito' }, { status: 409, statusText: 'Conflict' });
    await save;
    fixture.detectChanges();
    expect(component.saveState()).toBe('conflict');
    clickButton(fixture, 'Recarregar');
    await flushReload({ ...DETAIL, version: 2 });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(component.course()?.version).toBe(2);

    component.title = 'Angular do zero!!';
    const retry = component.saveCourseFields();
    http
      .expectOne('/api/v1/creator/courses/course-1')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await retry;
    fixture.detectChanges();
    expect(component.saveState()).toBe('error');
    clickButton(fixture, 'Tentar salvar');
    http.expectOne('/api/v1/creator/courses/course-1').flush({
      ...DETAIL,
      title: 'Angular do zero!!',
      version: 3,
    });
    await fixture.whenStable();
    expect(component.saveState()).toBe('saved');
  });

  it('dispara o autosave ao editar cada campo do formulário', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const setText = (selector: string, value: string) => {
      const input = root.querySelector(selector) as HTMLInputElement | HTMLTextAreaElement;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    setText('input[name="title"]', 'Angular do zero!');
    setText('textarea[name="description"]', 'Aprenda Angular do zero ao deploy.');
    setText('select[name="level"]', 'INTERMEDIATE');
    setText('input[name="workloadHours"]', '30');
    setText('input[name="coverUrl"]', 'https://cdn.exemplo.com/capa.png');
    setText('textarea[name="objectives"]', 'Criar componentes\nUsar serviços');
    setText('input[name="tagSlugs"]', 'angular, web');
    await new Promise((resolve) => setTimeout(resolve, 1300));
    const request = http.expectOne('/api/v1/creator/courses/course-1');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({
      title: 'Angular do zero!',
      description: 'Aprenda Angular do zero ao deploy.',
      level: 'INTERMEDIATE',
      workloadHours: 30,
      coverUrl: 'https://cdn.exemplo.com/capa.png',
      objectives: ['Criar componentes', 'Usar serviços'],
      tagSlugs: ['angular', 'web'],
      categorySlug: 'programacao',
      prerequisiteIds: [],
      expectedVersion: 1,
    });
    request.flush({ ...DETAIL, version: 2 });
    await fixture.whenStable();
    expect(fixture.componentInstance.saveState()).toBe('saved');
  });

  it('executa excluir módulo, renomear aula e descer aula e bloco pelos botões', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    clickButton(fixture, 'Descer', 1);
    const moveLesson = http.expectOne(
      '/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1',
    );
    expect(moveLesson.request.body).toEqual({
      title: 'Boas-vindas',
      position: 1,
      kind: 'TEXT',
      expectedVersion: 1,
    });
    moveLesson.flush({ ...DETAIL.modules[0].lessons[0], position: 1, version: 2 });
    await flushReload();
    await fixture.whenStable();
    fixture.detectChanges();

    clickButton(fixture, 'Descer', 2);
    const moveBlock = http.expectOne(
      '/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1/blocks/blk-1',
    );
    expect(moveBlock.request.body).toEqual({ kind: 'TEXT', content: 'Olá.', position: 1 });
    moveBlock.flush({ ...DETAIL.modules[0].lessons[0].blocks[0], position: 1 });
    await flushReload();
    await fixture.whenStable();
    fixture.detectChanges();

    const lessonInput = fixture.nativeElement.querySelector(
      'input[aria-label="Título da aula Boas-vindas"]',
    ) as HTMLInputElement;
    lessonInput.value = 'Boas-vindas ao curso';
    lessonInput.dispatchEvent(new Event('change'));
    const rename = http.expectOne('/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1');
    expect(rename.request.body).toEqual({
      title: 'Boas-vindas ao curso',
      position: 0,
      kind: 'TEXT',
      expectedVersion: 1,
    });
    rename.flush({ ...DETAIL.modules[0].lessons[0], title: 'Boas-vindas ao curso', version: 2 });
    await flushReload();
    await fixture.whenStable();
    fixture.detectChanges();

    clickButton(fixture, 'Excluir módulo');
    http.expectOne('/api/v1/creator/courses/course-1/modules/mod-1').flush(null);
    await flushReload({ ...DETAIL, modules: [] });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Adicionar módulo');
  });

  it('edita e salva o bloco pelo botão e rejeita pelo botão com parecer', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const block = DETAIL.modules[0].lessons[0].blocks[0];

    clickButton(fixture, 'Editar');
    fixture.detectChanges();
    const textarea = fixture.nativeElement.querySelector(
      'li.block textarea.field-textarea',
    ) as HTMLTextAreaElement;
    textarea.value = 'Olá, turma.';
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    clickButton(fixture, 'Salvar bloco');
    const save = http.expectOne(
      '/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1/blocks/blk-1',
    );
    expect(save.request.body).toEqual({ kind: 'TEXT', content: 'Olá, turma.', position: 0 });
    save.flush({ ...block, content: 'Olá, turma.' });
    await flushReload();
    await fixture.whenStable();
    fixture.detectChanges();

    component.course.set({ ...DETAIL, status: 'IN_REVIEW', version: 2 });
    TestBed.inject(IdentityApiService).permissions.set(['creator:review']);
    fixture.detectChanges();
    component.reviewComment = 'Conteúdo incompleto.';
    clickButton(fixture, 'Rejeitar');
    const reject = http.expectOne('/api/v1/creator/courses/course-1/review');
    expect(reject.request.body).toEqual({
      decision: 'REJECT',
      comment: 'Conteúdo incompleto.',
    });
    reject.flush({
      id: 'rev-1',
      courseId: 'course-1',
      reviewerId: 'user-2',
      decision: 'REJECT',
      comment: 'Conteúdo incompleto.',
      createdAt: '2026-12-11T00:00:00Z',
    });
    await flushReload({ ...DETAIL, status: 'DRAFT', version: 3 });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Rascunho');
  });

  it('alterna edição do colaborador e revoga material pelos botões', async () => {
    const fixture = await setup();
    await flushInitial(DETAIL, {
      ...SECTIONS,
      collaborators: [{ courseId: 'course-1', userId: 'user-2', canEdit: true, canPublish: false }],
      materials: [{ ...MATERIAL, status: 'QUARANTINED' }],
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    clickButton(fixture, 'Retirar edição');
    const toggle = http.expectOne('/api/v1/creator/courses/course-1/collaborators/user-2');
    expect(toggle.request.body).toEqual({ canEdit: false });
    toggle.flush({
      courseId: 'course-1',
      userId: 'user-2',
      canEdit: false,
      canPublish: false,
    });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Permitir edição');

    clickButton(fixture, 'Revogar');
    http.expectOne('/api/v1/materials/mat-1/revoke').flush({ ...MATERIAL, status: 'REVOKED' });
    await tick();
    http
      .expectOne('/api/v1/creator/courses/course-1/materials')
      .flush([{ ...MATERIAL, status: 'REVOKED' }]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Revogado');
  });

  it('exibe a prévia pelo botão e mostra erro quando ela falha', async () => {
    const fixture = await setup();
    await flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    clickButton(fixture, 'Ver prévia do curso');
    http.expectOne('/api/v1/creator/courses/course-1/preview').flush(DETAIL);
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Prévia privada');
    clickButton(fixture, 'Ocultar prévia');
    fixture.detectChanges();
    expect(fixture.componentInstance.preview()).toBeNull();

    const showAgain = fixture.componentInstance.togglePreview();
    http
      .expectOne('/api/v1/creator/courses/course-1/preview')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await showAgain;
    fixture.detectChanges();
    expect(fixture.componentInstance.previewError()).not.toBeNull();
  });

  it('preserva categoria e pré-requisitos no PATCH (backend os substitui)', async () => {
    const fixture = await setup();
    await flushInitial({
      ...DETAIL,
      categorySlug: 'programacao',
      prerequisites: ['course-9'],
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.title = 'Angular do zero!';
    const save = component.saveCourseFields();
    const request = http.expectOne('/api/v1/creator/courses/course-1');
    expect(request.request.body).toEqual(
      expect.objectContaining({
        categorySlug: 'programacao',
        prerequisiteIds: ['course-9'],
      }),
    );
    request.flush({ ...DETAIL, title: 'Angular do zero!', version: 2 });
    await save;
    expect(component.saveState()).toBe('saved');
  });

  it('mostra a data de publicação agendada quando existe', async () => {
    const fixture = await setup();
    await flushInitial({ ...DETAIL, scheduledAt: '2999-01-01T10:00:00Z' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Publicação agendada para 1 de jan. de 2999 às 07:00',
    );
  });

  it('não dispara autosave nem salva quando o curso não é editável', async () => {
    const fixture = await setup();
    await flushInitial({ ...DETAIL, status: 'PUBLISHED', version: 3 });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.queueAutosave();
    await component.saveCourseFields();
    await new Promise((resolve) => setTimeout(resolve, 1300));
    http.expectNone('/api/v1/creator/courses/course-1');
    expect(component.saveState()).toBe('idle');
  });

  it('mostra index-status do knowledge e reindexa com quota 429 tratada', async () => {
    const fixture = await setup();
    await flushInitial(DETAIL, {
      ...SECTIONS,
      materials: [
        {
          id: 'mat-1',
          courseId: 'course-1',
          fileName: 'apostila.pdf',
          sizeBytes: 1024,
          mimeType: 'application/pdf',
          license: null,
          indexEligible: true,
          status: 'VALIDATED',
          createdAt: '2026-12-11T00:00:00Z',
        },
      ],
    });
    await tick();
    http.expectOne('/api/v1/materials/mat-1/index-status').flush({
      materialId: 'mat-1',
      courseId: 'course-1',
      revision: 1,
      state: 'INDEXED',
      jobStatus: 'INDEXED',
      attempt: 1,
      failureCode: null,
      chunkCount: 8,
      modelVersion: 'deterministic-hash-v1',
      updatedAt: '2026-12-11T00:00:00Z',
    });
    await tick();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('indexação: Indexado');
    expect(text).toContain('Reindexar');

    const component = fixture.componentInstance;
    const reindexing = component.reindexMaterial('mat-1');
    const request = http.expectOne('/api/v1/creator/materials/mat-1/reindex');
    expect(request.request.method).toBe('POST');
    request.flush(
      { title: 'Quota', status: 429, code: 'quota_exceeded' },
      { status: 429, statusText: 'Too Many Requests' },
    );
    await reindexing;
    expect(component.reindexingId()).toBeNull();
  });
});

describe('CourseEditorPageComponent sem id na rota', () => {
  it('mostra erro quando não há id do curso na rota', async () => {
    await TestBed.configureTestingModule({
      imports: [CourseEditorPageComponent],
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
    const fixture = TestBed.createComponent(CourseEditorPageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Curso não encontrado.');
    http.verify();
  });
});
