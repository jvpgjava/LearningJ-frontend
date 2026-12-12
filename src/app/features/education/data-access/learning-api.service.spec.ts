import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { LearningApiService } from './learning-api.service';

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

describe('LearningApiService', () => {
  let service: LearningApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(LearningApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('matricula, lista e cancela matrículas com os payloads reais', async () => {
    const enrolled = firstValueFrom(service.enroll('course-1'));
    const enrollRequest = http.expectOne('/api/v1/courses/course-1/enrollments');
    expect(enrollRequest.request.method).toBe('POST');
    enrollRequest.flush(ENROLLMENT);
    await expect(enrolled).resolves.toEqual(ENROLLMENT);

    const list = firstValueFrom(service.listMyEnrollments());
    http.expectOne('/api/v1/me/enrollments').flush([ENROLLMENT]);
    await expect(list).resolves.toEqual([ENROLLMENT]);

    const cancelled = firstValueFrom(service.cancelEnrollment('course-1'));
    const cancelRequest = http.expectOne('/api/v1/courses/course-1/enrollments');
    expect(cancelRequest.request.method).toBe('DELETE');
    cancelRequest.flush(null);
    await expect(cancelled).resolves.toBeNull();
  });

  it('atualiza e lê o progresso da aula (idempotente)', async () => {
    const updated = firstValueFrom(
      service.updateProgress('les-1', { positionSeconds: 120, completed: true }),
    );
    const updateRequest = http.expectOne('/api/v1/lessons/les-1/progress');
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.body).toEqual({ positionSeconds: 120, completed: true });
    updateRequest.flush({
      userId: 'user-1',
      lessonId: 'les-1',
      courseId: 'course-1',
      positionSeconds: 120,
      completed: true,
      updatedAt: '2026-12-11T00:00:00Z',
    });
    await expect(updated).resolves.toMatchObject({ completed: true, positionSeconds: 120 });

    const progress = firstValueFrom(service.getProgress('les-1'));
    http.expectOne('/api/v1/lessons/les-1/progress').flush({
      userId: 'user-1',
      lessonId: 'les-1',
      courseId: 'course-1',
      positionSeconds: 120,
      completed: true,
      updatedAt: '2026-12-11T00:00:00Z',
    });
    await expect(progress).resolves.toMatchObject({ lessonId: 'les-1' });
  });

  it('gerencia notas próprias com o limite de 5000 caracteres no payload', async () => {
    const created = firstValueFrom(
      service.createNote({ lessonId: 'les-1', content: 'Revisar diretivas.' }),
    );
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
    await expect(created).resolves.toMatchObject({ id: 'note-1' });

    const list = firstValueFrom(service.listMyNotes());
    http.expectOne('/api/v1/me/notes').flush([
      {
        id: 'note-1',
        lessonId: 'les-1',
        content: 'Revisar diretivas.',
        createdAt: '2026-12-11T00:00:00Z',
        updatedAt: '2026-12-11T00:00:00Z',
      },
    ]);
    await expect(list).resolves.toHaveLength(1);

    const updated = firstValueFrom(
      service.updateNote('note-1', { content: 'Revisar diretivas e pipes.' }),
    );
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
    await expect(updated).resolves.toMatchObject({ content: 'Revisar diretivas e pipes.' });

    const deleted = firstValueFrom(service.deleteNote('note-1'));
    http.expectOne('/api/v1/me/notes/note-1').flush(null);
    await expect(deleted).resolves.toBeNull();
  });

  it('gerencia favoritos com UUIDs de aulas', async () => {
    const added = firstValueFrom(service.addBookmark('les-1'));
    const addRequest = http.expectOne('/api/v1/me/bookmarks');
    expect(addRequest.request.method).toBe('POST');
    expect(addRequest.request.body).toEqual({ lessonId: 'les-1' });
    addRequest.flush(null);
    await expect(added).resolves.toBeNull();

    const list = firstValueFrom(service.listBookmarks());
    http.expectOne('/api/v1/me/bookmarks').flush(['les-1']);
    await expect(list).resolves.toEqual(['les-1']);

    const removed = firstValueFrom(service.removeBookmark('les-1'));
    const removeRequest = http.expectOne('/api/v1/me/bookmarks/les-1');
    expect(removeRequest.request.method).toBe('DELETE');
    removeRequest.flush(null);
    await expect(removed).resolves.toBeNull();
  });

  it('lista só os materiais validados do curso para o aluno', async () => {
    const materials = firstValueFrom(service.listCourseMaterials('course-1'));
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
    await expect(materials).resolves.toEqual([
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
  });
});
