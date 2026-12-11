import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { CertificateApiService } from './certificate-api.service';
import { PathApiService } from './path-api.service';

const PATH = {
  id: 'path-1',
  title: 'Trilha Angular',
  description: 'Do zero ao avançado.',
  ownerId: 'user-2',
  status: 'DRAFT',
  createdAt: '2026-12-11T00:00:00Z',
};

const CERTIFICATE = {
  id: 'cert-1',
  userId: 'user-1',
  courseId: 'course-1',
  courseTitle: 'Angular do zero',
  courseSlug: 'angular-do-zero',
  code: 'ABC123DEF456',
  status: 'ACTIVE',
  shared: false,
  issuedAt: '2026-12-11T00:00:00Z',
  revokedAt: null,
};

describe('PathApiService', () => {
  let service: PathApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PathApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('lista trilhas publicadas e lê detalhe, cursos e progresso', async () => {
    const list = firstValueFrom(service.listPaths());
    http.expectOne('/api/v1/paths').flush([PATH]);
    await expect(list).resolves.toEqual([PATH]);

    const detail = firstValueFrom(service.getPath('path-1'));
    http.expectOne('/api/v1/paths/path-1').flush(PATH);
    await expect(detail).resolves.toEqual(PATH);

    const courses = firstValueFrom(service.listPathCourses('path-1'));
    http
      .expectOne('/api/v1/paths/path-1/courses')
      .flush([{ courseId: 'course-1', position: 0, prerequisiteCourseId: null }]);
    await expect(courses).resolves.toEqual([
      { courseId: 'course-1', position: 0, prerequisiteCourseId: null },
    ]);

    const progress = firstValueFrom(service.getPathProgress('path-1'));
    http.expectOne('/api/v1/paths/path-1/progress').flush({
      pathId: 'path-1',
      title: 'Trilha Angular',
      overallPercent: 50,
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
    await expect(progress).resolves.toMatchObject({ overallPercent: 50 });
  });

  it('entrega projeto e gerencia trilhas do criador', async () => {
    const project = firstValueFrom(
      service.submitProject('path-1', {
        title: 'Meu portfólio',
        portfolioUrl: 'https://example.com/portfolio',
      }),
    );
    const submit = http.expectOne('/api/v1/paths/path-1/projects');
    expect(submit.request.method).toBe('POST');
    expect(submit.request.body).toEqual({
      title: 'Meu portfólio',
      portfolioUrl: 'https://example.com/portfolio',
    });
    submit.flush({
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
    await expect(project).resolves.toMatchObject({ status: 'SUBMITTED' });

    const created = firstValueFrom(service.createPath({ title: 'Trilha Angular' }));
    http.expectOne('/api/v1/creator/paths').flush(PATH);
    await expect(created).resolves.toEqual(PATH);

    const published = firstValueFrom(service.publishPath('path-1'));
    http.expectOne('/api/v1/creator/paths/path-1/publish').flush({
      ...PATH,
      status: 'PUBLISHED',
    });
    await expect(published).resolves.toMatchObject({ status: 'PUBLISHED' });

    const added = firstValueFrom(service.addPathCourse('path-1', { courseId: 'course-1' }));
    const add = http.expectOne('/api/v1/creator/paths/path-1/courses');
    expect(add.request.method).toBe('POST');
    expect(add.request.body).toEqual({ courseId: 'course-1' });
    add.flush({ courseId: 'course-1', position: 0, prerequisiteCourseId: null });
    await expect(added).resolves.toMatchObject({ courseId: 'course-1' });

    const removed = firstValueFrom(service.removePathCourse('path-1', 'course-1'));
    const remove = http.expectOne('/api/v1/creator/paths/path-1/courses/course-1');
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null);
    await expect(removed).resolves.toBeNull();

    const feedback = firstValueFrom(
      service.giveProjectFeedback('path-1', 'proj-1', { feedback: 'Ótimo.' }),
    );
    const fb = http.expectOne('/api/v1/creator/paths/path-1/projects/proj-1/feedback');
    expect(fb.request.method).toBe('POST');
    expect(fb.request.body).toEqual({ feedback: 'Ótimo.' });
    fb.flush({ status: 'REVIEWED', feedback: 'Ótimo.' });
    await expect(feedback).resolves.toMatchObject({ status: 'REVIEWED' });
  });
});

describe('CertificateApiService', () => {
  let service: CertificateApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CertificateApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('lista meus certificados, baixa o PDF como blob e alterna compartilhamento', async () => {
    const list = firstValueFrom(service.listMyCertificates());
    http.expectOne('/api/v1/me/certificates').flush([CERTIFICATE]);
    await expect(list).resolves.toEqual([CERTIFICATE]);

    const blob = new Blob(['%PDF-fake'], { type: 'application/pdf' });
    const downloaded = firstValueFrom(service.downloadCertificate('cert-1'));
    const download = http.expectOne('/api/v1/me/certificates/cert-1/download');
    expect(download.request.method).toBe('GET');
    download.flush(blob);
    await expect(downloaded).resolves.toBe(blob);

    const shared = firstValueFrom(service.setShared('cert-1', true));
    const share = http.expectOne('/api/v1/me/certificates/cert-1/share');
    expect(share.request.method).toBe('POST');
    expect(share.request.body).toEqual({ shared: true });
    share.flush({ ...CERTIFICATE, shared: true });
    await expect(shared).resolves.toMatchObject({ shared: true });
  });

  it('revoga certificado (criador) e verifica código publicamente', async () => {
    const revoked = firstValueFrom(service.revokeCertificate('cert-1', 'Fraude.'));
    const revoke = http.expectOne('/api/v1/creator/certificates/cert-1/revoke');
    expect(revoke.request.method).toBe('POST');
    expect(revoke.request.body).toEqual({ reason: 'Fraude.' });
    revoke.flush({ ...CERTIFICATE, status: 'REVOKED', revokedAt: '2026-12-11T12:00:00Z' });
    await expect(revoked).resolves.toMatchObject({ status: 'REVOKED' });

    const verified = firstValueFrom(service.verifyCertificate('ABC123DEF456'));
    http.expectOne('/api/v1/certificates/verify/ABC123DEF456').flush({
      code: 'ABC123DEF456',
      valid: true,
      status: 'ACTIVE',
      courseTitle: 'Angular do zero',
      issuedAt: '2026-12-11T00:00:00Z',
      shared: true,
    });
    await expect(verified).resolves.toMatchObject({ valid: true, status: 'ACTIVE' });
  });
});
