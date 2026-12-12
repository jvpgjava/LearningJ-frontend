import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { problemCode } from '../../../core/http/problem-details';
import { GenerationApiService } from './generation-api.service';

const JOB = {
  id: 'job-1',
  kind: 'QUIZ',
  status: 'QUEUED',
  topic: 'Frações',
  difficulty: 'EASY',
  language: null,
  promptVersion: 'generation-v1',
  provider: null,
  model: null,
  fallback: false,
  createdAt: '2026-12-12T00:00:00Z',
  updatedAt: '2026-12-12T00:00:00Z',
};

describe('GenerationApiService (contrato F05/A05-A06)', () => {
  let service: GenerationApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(GenerationApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('cria job com Idempotency-Key e payload real, aceita 202 sem conteúdo', async () => {
    const created = firstValueFrom(
      service.createGeneration({ kind: 'QUIZ', topic: 'Frações', difficulty: 'EASY' }, 'idem-1'),
    );
    const request = http.expectOne('/api/v1/ai/generations');
    expect(request.request.method).toBe('POST');
    expect(request.request.headers.get('Idempotency-Key')).toBe('idem-1');
    expect(request.request.body).toEqual({
      kind: 'QUIZ',
      topic: 'Frações',
      difficulty: 'EASY',
      language: null,
    });
    request.flush(JOB, { status: 202, statusText: 'Accepted' });
    const job = await created;
    expect(job.status).toBe('QUEUED');
    expect(job.content).toBeUndefined();
    expect(job.answerKey).toBeUndefined();
  });

  it('lista, detalha com gabarito separado, cancela, revisa e importa', async () => {
    const list = firstValueFrom(service.listGenerations());
    http.expectOne('/api/v1/ai/generations?limit=50').flush([JOB]);
    await expect(list).resolves.toEqual([JOB]);

    const detail = firstValueFrom(service.getGeneration('job-1'));
    http.expectOne('/api/v1/ai/generations/job-1').flush({
      ...JOB,
      status: 'PENDING_REVIEW',
      provider: 'offline-structured',
      model: 'none',
      fallback: true,
      content: { title: 'Frações' },
      answerKey: [{ index: 0, correctIndex: 1, explanation: 'Porque sim.' }],
    });
    const job = await detail;
    expect(job.fallback).toBe(true);
    expect(job.answerKey?.[0].correctIndex).toBe(1);

    const cancelled = firstValueFrom(service.cancelGeneration('job-1'));
    const cancelRequest = http.expectOne('/api/v1/ai/generations/job-1/cancel');
    expect(cancelRequest.request.method).toBe('POST');
    cancelRequest.flush({ ...JOB, status: 'CANCELLED' });
    await expect(cancelled).resolves.toMatchObject({ status: 'CANCELLED' });

    const reviewed = firstValueFrom(service.reviewGeneration('job-1', { approve: true }));
    const reviewRequest = http.expectOne('/api/v1/ai/generations/job-1/review');
    expect(reviewRequest.request.body).toEqual({ approve: true, note: null });
    reviewRequest.flush({ ...JOB, status: 'APPROVED' });
    await expect(reviewed).resolves.toMatchObject({ status: 'APPROVED' });

    const imported = firstValueFrom(service.importGeneration('job-1'));
    http
      .expectOne('/api/v1/ai/generations/job-1/import')
      .flush({ ...JOB, status: 'IMPORTED', importedId: 'draft-1' });
    await expect(imported).resolves.toMatchObject({ status: 'IMPORTED', importedId: 'draft-1' });
  });

  it('dicas e revisão da arena com payloads reais', async () => {
    const hint = firstValueFrom(
      service.requestHint({
        statement: 'Some dois números',
        level: 2,
        studentCode: 'class Main {}',
      }),
    );
    const hintRequest = http.expectOne('/api/v1/ai/code-arena/hints');
    expect(hintRequest.request.body).toEqual({
      statement: 'Some dois números',
      level: 2,
      studentCode: 'class Main {}',
    });
    hintRequest.flush({
      provider: 'offline-structured',
      model: 'none',
      fallback: true,
      content: { hint: 'Pense na entrada.', level: 2 },
    });
    await expect(hint).resolves.toMatchObject({ content: { level: 2 } });

    const review = firstValueFrom(
      service.requestReview({ language: 'JAVA', code: 'class Main {}' }),
    );
    const reviewRequest = http.expectOne('/api/v1/ai/code-arena/reviews');
    expect(reviewRequest.request.body).toEqual({
      language: 'JAVA',
      code: 'class Main {}',
      statement: null,
    });
    reviewRequest.flush({
      provider: 'offline-structured',
      model: 'none',
      fallback: true,
      content: { summary: 'Ok', issues: [], suggestions: [], complexity: 'O(1)' },
    });
    await expect(review).resolves.toMatchObject({ content: { complexity: 'O(1)' } });
  });

  it('propaga codes do Problem Details (409/429/503)', async () => {
    const conflict = firstValueFrom(
      service.createGeneration({ kind: 'QUIZ', topic: 'X' }, 'idem-2'),
    );
    http
      .expectOne('/api/v1/ai/generations')
      .flush(
        { title: 'Conflict', status: 409, code: 'idempotency_conflict' },
        { status: 409, statusText: 'Conflict' },
      );
    await expect(conflict).rejects.toSatisfy(
      (error: unknown) => problemCode(error) === 'idempotency_conflict',
    );

    const quota = firstValueFrom(service.requestHint({ statement: 'X', level: 1 }));
    http
      .expectOne('/api/v1/ai/code-arena/hints')
      .flush(
        { title: 'Quota', status: 429, code: 'quota_exceeded' },
        { status: 429, statusText: 'Too Many Requests' },
      );
    await expect(quota).rejects.toSatisfy(
      (error: unknown) => problemCode(error) === 'quota_exceeded',
    );

    const unavailable = firstValueFrom(service.importGeneration('job-1'));
    http
      .expectOne('/api/v1/ai/generations/job-1/import')
      .flush(
        { title: 'Unavailable', status: 503, code: 'education_import_unavailable' },
        { status: 503, statusText: 'Service Unavailable' },
      );
    await expect(unavailable).rejects.toSatisfy(
      (error: unknown) => problemCode(error) === 'education_import_unavailable',
    );
  });
});
