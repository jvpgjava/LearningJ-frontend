import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { CreatorApiService } from './creator-api.service';

const SUMMARY = {
  id: 'course-1',
  slug: 'angular-do-zero',
  title: 'Angular do zero',
  description: 'Aprenda Angular.',
  level: 'BEGINNER',
  workloadHours: 20,
  coverUrl: null,
  ownerId: 'user-1',
  status: 'DRAFT',
  version: 1,
};

describe('CreatorApiService', () => {
  let service: CreatorApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CreatorApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('cria curso com o payload real e lista cursos próprios e colaborativos', async () => {
    const created = firstValueFrom(
      service.createCourse({ slug: 'angular-do-zero', title: 'Angular do zero' }),
    );
    const createRequest = http.expectOne('/api/v1/creator/courses');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual({
      slug: 'angular-do-zero',
      title: 'Angular do zero',
    });
    createRequest.flush(SUMMARY);
    await expect(created).resolves.toEqual(SUMMARY);

    const list = firstValueFrom(service.listMyCourses());
    http.expectOne('/api/v1/creator/courses').flush([SUMMARY]);
    await expect(list).resolves.toEqual([SUMMARY]);
  });

  it('atualiza o curso com expectedVersion (versão otimista)', async () => {
    const updated = firstValueFrom(
      service.updateCourse('course-1', { title: 'Angular do zero!', expectedVersion: 1 }),
    );
    const request = http.expectOne('/api/v1/creator/courses/course-1');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ title: 'Angular do zero!', expectedVersion: 1 });
    request.flush({ ...SUMMARY, title: 'Angular do zero!', version: 2 });
    await expect(updated).resolves.toMatchObject({ version: 2 });
  });

  it('gerencia módulos, aulas e blocos com os payloads reais', async () => {
    const module = firstValueFrom(
      service.createModule('course-1', { title: 'Introdução', position: 0 }),
    );
    const createModule = http.expectOne('/api/v1/creator/courses/course-1/modules');
    expect(createModule.request.method).toBe('POST');
    expect(createModule.request.body).toEqual({ title: 'Introdução', position: 0 });
    createModule.flush({
      id: 'mod-1',
      courseId: 'course-1',
      title: 'Introdução',
      position: 0,
      version: 1,
    });
    await expect(module).resolves.toMatchObject({ id: 'mod-1' });

    const updatedModule = firstValueFrom(
      service.updateModule('course-1', 'mod-1', {
        title: 'Introdução!',
        position: 1,
        expectedVersion: 1,
      }),
    );
    const updateModule = http.expectOne('/api/v1/creator/courses/course-1/modules/mod-1');
    expect(updateModule.request.method).toBe('PATCH');
    expect(updateModule.request.body).toEqual({
      title: 'Introdução!',
      position: 1,
      expectedVersion: 1,
    });
    updateModule.flush({
      id: 'mod-1',
      courseId: 'course-1',
      title: 'Introdução!',
      position: 1,
      version: 2,
    });
    await expect(updatedModule).resolves.toMatchObject({ version: 2 });

    const lesson = firstValueFrom(
      service.createLesson('course-1', 'mod-1', { title: 'Boas-vindas', kind: 'TEXT' }),
    );
    const createLesson = http.expectOne('/api/v1/creator/courses/course-1/modules/mod-1/lessons');
    expect(createLesson.request.body).toEqual({ title: 'Boas-vindas', kind: 'TEXT' });
    createLesson.flush({
      id: 'les-1',
      moduleId: 'mod-1',
      title: 'Boas-vindas',
      position: 0,
      kind: 'TEXT',
      version: 1,
    });
    await expect(lesson).resolves.toMatchObject({ id: 'les-1' });

    const updatedLesson = firstValueFrom(
      service.updateLesson('course-1', 'mod-1', 'les-1', {
        title: 'Boas-vindas!',
        position: 0,
        kind: 'VIDEO',
        expectedVersion: 1,
      }),
    );
    const updateLesson = http.expectOne(
      '/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1',
    );
    expect(updateLesson.request.method).toBe('PATCH');
    expect(updateLesson.request.body).toEqual({
      title: 'Boas-vindas!',
      position: 0,
      kind: 'VIDEO',
      expectedVersion: 1,
    });
    updateLesson.flush({
      id: 'les-1',
      moduleId: 'mod-1',
      title: 'Boas-vindas!',
      position: 0,
      kind: 'VIDEO',
      version: 2,
    });
    await expect(updatedLesson).resolves.toMatchObject({ kind: 'VIDEO' });

    const block = firstValueFrom(
      service.createBlock('course-1', 'mod-1', 'les-1', { kind: 'TEXT', content: 'Olá.' }),
    );
    const createBlock = http.expectOne(
      '/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1/blocks',
    );
    expect(createBlock.request.body).toEqual({ kind: 'TEXT', content: 'Olá.' });
    createBlock.flush({
      id: 'blk-1',
      lessonId: 'les-1',
      kind: 'TEXT',
      content: 'Olá.',
      position: 0,
    });
    await expect(block).resolves.toMatchObject({ id: 'blk-1' });

    const updatedBlock = firstValueFrom(
      service.updateBlock('course-1', 'mod-1', 'les-1', 'blk-1', {
        kind: 'TEXT',
        content: 'Olá!',
        position: 0,
      }),
    );
    const updateBlock = http.expectOne(
      '/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1/blocks/blk-1',
    );
    expect(updateBlock.request.method).toBe('PATCH');
    expect(updateBlock.request.body).toEqual({ kind: 'TEXT', content: 'Olá!', position: 0 });
    updateBlock.flush({
      id: 'blk-1',
      lessonId: 'les-1',
      kind: 'TEXT',
      content: 'Olá!',
      position: 0,
    });
    await expect(updatedBlock).resolves.toMatchObject({ content: 'Olá!' });

    const deletedBlock = firstValueFrom(service.deleteBlock('course-1', 'mod-1', 'les-1', 'blk-1'));
    http
      .expectOne('/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1/blocks/blk-1')
      .flush(null);
    await expect(deletedBlock).resolves.toBeNull();

    const deletedLesson = firstValueFrom(service.deleteLesson('course-1', 'mod-1', 'les-1'));
    http.expectOne('/api/v1/creator/courses/course-1/modules/mod-1/lessons/les-1').flush(null);
    await expect(deletedLesson).resolves.toBeNull();

    const deletedModule = firstValueFrom(service.deleteModule('course-1', 'mod-1'));
    http.expectOne('/api/v1/creator/courses/course-1/modules/mod-1').flush(null);
    await expect(deletedModule).resolves.toBeNull();
  });

  it('executa o fluxo de publicação com os payloads reais', async () => {
    const submitted = firstValueFrom(service.submitReview('course-1'));
    http.expectOne('/api/v1/creator/courses/course-1/submit-review').flush({
      ...SUMMARY,
      status: 'IN_REVIEW',
    });
    await expect(submitted).resolves.toMatchObject({ status: 'IN_REVIEW' });

    const reviewed = firstValueFrom(
      service.reviewCourse('course-1', { decision: 'APPROVE', comment: 'Ótimo curso.' }),
    );
    const reviewRequest = http.expectOne('/api/v1/creator/courses/course-1/review');
    expect(reviewRequest.request.body).toEqual({ decision: 'APPROVE', comment: 'Ótimo curso.' });
    reviewRequest.flush({
      id: 'rev-1',
      courseId: 'course-1',
      reviewerId: 'user-2',
      decision: 'APPROVE',
      comment: 'Ótimo curso.',
      createdAt: '2026-12-11T00:00:00Z',
    });
    await expect(reviewed).resolves.toMatchObject({ decision: 'APPROVE' });

    const scheduled = firstValueFrom(
      service.scheduleCourse('course-1', { publishAt: '2026-12-20T10:00:00.000Z' }),
    );
    const scheduleRequest = http.expectOne('/api/v1/creator/courses/course-1/schedule');
    expect(scheduleRequest.request.body).toEqual({ publishAt: '2026-12-20T10:00:00.000Z' });
    scheduleRequest.flush({ ...SUMMARY, status: 'APPROVED', version: 3 });
    await expect(scheduled).resolves.toMatchObject({ status: 'APPROVED' });

    const published = firstValueFrom(service.publishCourse('course-1'));
    http.expectOne('/api/v1/creator/courses/course-1/publish').flush({
      ...SUMMARY,
      status: 'PUBLISHED',
    });
    await expect(published).resolves.toMatchObject({ status: 'PUBLISHED' });

    const archived = firstValueFrom(service.archiveCourse('course-1'));
    http.expectOne('/api/v1/creator/courses/course-1/archive').flush({
      ...SUMMARY,
      status: 'ARCHIVED',
    });
    await expect(archived).resolves.toMatchObject({ status: 'ARCHIVED' });
  });

  it('gerencia colaboradores, revisões, fila, dashboard, prévia, métricas e index-status', async () => {
    const collaborators = firstValueFrom(service.listCollaborators('course-1'));
    http
      .expectOne('/api/v1/creator/courses/course-1/collaborators')
      .flush([{ courseId: 'course-1', userId: 'user-2', canEdit: true, canPublish: false }]);
    await expect(collaborators).resolves.toHaveLength(1);

    const added = firstValueFrom(
      service.addCollaborator('course-1', { userId: 'user-3', canEdit: true }),
    );
    const addRequest = http.expectOne('/api/v1/creator/courses/course-1/collaborators');
    expect(addRequest.request.body).toEqual({ userId: 'user-3', canEdit: true });
    addRequest.flush({ courseId: 'course-1', userId: 'user-3', canEdit: true, canPublish: false });
    await expect(added).resolves.toMatchObject({ userId: 'user-3' });

    const updated = firstValueFrom(
      service.updateCollaborator('course-1', 'user-3', { canPublish: true }),
    );
    const updateRequest = http.expectOne('/api/v1/creator/courses/course-1/collaborators/user-3');
    expect(updateRequest.request.method).toBe('PATCH');
    expect(updateRequest.request.body).toEqual({ canPublish: true });
    updateRequest.flush({
      courseId: 'course-1',
      userId: 'user-3',
      canEdit: true,
      canPublish: true,
    });
    await expect(updated).resolves.toMatchObject({ canPublish: true });

    const removed = firstValueFrom(service.removeCollaborator('course-1', 'user-3'));
    http.expectOne('/api/v1/creator/courses/course-1/collaborators/user-3').flush(null);
    await expect(removed).resolves.toBeNull();

    const revisions = firstValueFrom(service.listRevisions('course-1'));
    http.expectOne('/api/v1/creator/courses/course-1/revisions').flush([
      {
        id: 'rev-1',
        courseId: 'course-1',
        version: 1,
        title: 'Angular do zero',
        description: null,
        level: 'BEGINNER',
        workloadHours: 20,
        coverUrl: null,
        createdBy: 'user-1',
        createdAt: '2026-12-11T00:00:00Z',
      },
    ]);
    await expect(revisions).resolves.toHaveLength(1);

    const restored = firstValueFrom(service.restoreRevision('course-1', 1));
    http.expectOne('/api/v1/creator/courses/course-1/revisions/1/restore').flush({
      ...SUMMARY,
      status: 'DRAFT',
      version: 4,
    });
    await expect(restored).resolves.toMatchObject({ status: 'DRAFT', version: 4 });

    const queue = firstValueFrom(service.listReviewQueue());
    http.expectOne('/api/v1/creator/review-queue').flush([SUMMARY]);
    await expect(queue).resolves.toHaveLength(1);

    const dashboard = firstValueFrom(service.getDashboard());
    http.expectOne('/api/v1/creator/dashboard').flush({
      draft: 1,
      inReview: 0,
      approved: 0,
      published: 2,
      archived: 0,
      pendingReviews: 0,
      totalEnrollments: 10,
      totalCompletions: 3,
      recentCourses: [
        { id: 'course-1', slug: 'angular-do-zero', title: 'Angular do zero', status: 'DRAFT' },
      ],
    });
    await expect(dashboard).resolves.toMatchObject({ draft: 1, totalEnrollments: 10 });

    const preview = firstValueFrom(service.getPreview('course-1'));
    http.expectOne('/api/v1/creator/courses/course-1/preview').flush({ ...SUMMARY, modules: [] });
    await expect(preview).resolves.toMatchObject({ id: 'course-1' });

    const metrics = firstValueFrom(service.getMetrics('course-1'));
    http.expectOne('/api/v1/creator/courses/course-1/metrics').flush({
      courseId: 'course-1',
      enrollments: 10,
      activeEnrollments: 8,
      completions: 3,
      averageProgressPercent: 45.5,
      lessons: 12,
      materialsValidated: 2,
      materialsQuarantined: 1,
    });
    await expect(metrics).resolves.toMatchObject({ enrollments: 10, lessons: 12 });

    const indexStatus = firstValueFrom(service.getIndexStatus('course-1'));
    http.expectOne('/api/v1/creator/courses/course-1/index-status').flush([
      {
        materialId: 'mat-1',
        fileName: 'aula.pdf',
        status: 'VALIDATED',
        indexEligible: true,
        indexStatus: 'PENDING_INDEX',
      },
    ]);
    await expect(indexStatus).resolves.toEqual([
      {
        materialId: 'mat-1',
        fileName: 'aula.pdf',
        status: 'VALIDATED',
        indexEligible: true,
        indexStatus: 'PENDING_INDEX',
      },
    ]);
  });
});
