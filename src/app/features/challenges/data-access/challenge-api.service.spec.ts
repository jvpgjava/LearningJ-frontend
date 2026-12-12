import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { problemCode } from '../../../core/http/problem-details';
import { ChallengeApiService } from './challenge-api.service';
import type { ChallengeContent } from './challenge.models';

const PUBLIC_CHALLENGE = {
  id: 'ch-1',
  status: 'PUBLISHED',
  version: 1,
  title: 'Soma',
  difficulty: 'EASY',
  statement: 'Some dois números.',
  examples: [{ input: '1 2', output: '3' }],
  starterCode: { JAVA: 'class Main {}' },
  publicTests: [{ name: 'exemplo', input: '1 2', expectedOutput: '3' }],
  hintsCount: 2,
  timeLimitMs: 2000,
  memoryLimitMb: 256,
  maxCodeBytes: 65536,
  executionEnabled: false,
};

const CONTENT: ChallengeContent = {
  title: 'Soma',
  difficulty: 'EASY',
  tags: ['aritmética'],
  objectives: ['Ler entrada'],
  statement: 'Some dois números.',
  constraints: ['Inteiros'],
  inputContract: 'Dois inteiros',
  outputContract: 'A soma',
  examples: [{ input: '1 2', output: '3' }],
  starterCode: { JAVA: 'class Main {}' },
  referenceSolution: { language: 'JAVA', code: 'class Main { /* solução */ }' },
  publicTests: [{ name: 'exemplo', input: '1 2', expectedOutput: '3' }],
  hiddenTests: [{ name: 'oculto', input: '4 5', expectedOutput: '9' }],
  expectedComplexity: 'O(1)',
  hints: ['Leia com Scanner'],
  rationale: 'Aquecimento',
};

const MANAGE = {
  id: 'ch-1',
  ownerId: 'user-1',
  status: 'DRAFT',
  version: 1,
  publishedVersion: null,
  validationStatus: 'NOT_VALIDATED',
  validatedVersion: null,
  content: CONTENT,
  executionEnabled: false,
};

describe('ChallengeApiService (contrato F05/E09)', () => {
  let service: ChallengeApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ChallengeApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('catálogo e detalhe públicos sem ocultos/solução, flag desligada', async () => {
    const list = firstValueFrom(service.listChallenges());
    http.expectOne('/api/v1/challenges?limit=50').flush([PUBLIC_CHALLENGE]);
    const challenges = await list;
    expect(challenges[0].executionEnabled).toBe(false);
    expect(challenges[0]).not.toHaveProperty('hiddenTests');
    expect(challenges[0]).not.toHaveProperty('referenceSolution');

    const detail = firstValueFrom(service.getChallenge('ch-1'));
    http.expectOne('/api/v1/challenges/ch-1').flush(PUBLIC_CHALLENGE);
    await expect(detail).resolves.toMatchObject({ hintsCount: 2 });

    const hint = firstValueFrom(service.getHint('ch-1', 1));
    http
      .expectOne('/api/v1/challenges/ch-1/hints/1')
      .flush({ challengeId: 'ch-1', level: 1, hint: 'Leia com Scanner' });
    await expect(hint).resolves.toMatchObject({ level: 1 });
  });

  it('submissão com Idempotency-Key e histórico sem nomes ocultos', async () => {
    const submitted = firstValueFrom(
      service.submitCode('ch-1', { language: 'JAVA', code: 'class Main {}' }, 'idem-1'),
    );
    const request = http.expectOne('/api/v1/challenges/ch-1/submissions');
    expect(request.request.headers.get('Idempotency-Key')).toBe('idem-1');
    expect(request.request.body).toEqual({ language: 'JAVA', code: 'class Main {}' });
    request.flush(
      {
        id: 'sub-1',
        challengeId: 'ch-1',
        challengeVersion: 1,
        language: 'JAVA',
        status: 'QUEUED',
        verdict: null,
      },
      { status: 202, statusText: 'Accepted' },
    );
    await expect(submitted).resolves.toMatchObject({ status: 'QUEUED' });

    const history = firstValueFrom(service.listSubmissions());
    http.expectOne('/api/v1/submissions?limit=50').flush([
      {
        id: 'sub-1',
        challengeId: 'ch-1',
        challengeVersion: 1,
        language: 'JAVA',
        status: 'COMPLETED',
        verdict: 'WRONG_ANSWER',
        publicTestResults: [{ name: 'exemplo', passed: false, hidden: false }],
        hiddenTestsPassed: 0,
        hiddenTestsTotal: 1,
      },
    ]);
    const submissions = await history;
    expect(submissions[0].hiddenTestsTotal).toBe(1);
    expect(JSON.stringify(submissions)).not.toContain('oculto');

    const one = firstValueFrom(service.getSubmission('sub-1'));
    http.expectOne('/api/v1/submissions/sub-1').flush({ id: 'sub-1', status: 'COMPLETED' });
    await expect(one).resolves.toMatchObject({ id: 'sub-1' });
  });

  it('gestão: CRUD, revisão, validar/publicar e ai-drafts', async () => {
    const created = firstValueFrom(service.createChallenge({ content: CONTENT }));
    const createRequest = http.expectOne('/api/v1/creator/challenges');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual({ content: CONTENT });
    createRequest.flush(MANAGE, { status: 201, statusText: 'Created' });
    await expect(created).resolves.toMatchObject({ status: 'DRAFT' });

    const mine = firstValueFrom(service.listMyChallenges());
    http.expectOne('/api/v1/creator/challenges?limit=50').flush([MANAGE]);
    await expect(mine).resolves.toHaveLength(1);

    const detail = firstValueFrom(service.getMyChallenge('ch-1'));
    http.expectOne('/api/v1/creator/challenges/ch-1').flush(MANAGE);
    await expect(detail).resolves.toMatchObject({ validationStatus: 'NOT_VALIDATED' });

    const updated = firstValueFrom(service.updateChallenge('ch-1', { content: CONTENT }));
    const updateRequest = http.expectOne('/api/v1/creator/challenges/ch-1');
    expect(updateRequest.request.method).toBe('PUT');
    updateRequest.flush({ ...MANAGE, version: 2 });
    await expect(updated).resolves.toMatchObject({ version: 2 });

    const submitted = firstValueFrom(service.submitForReview('ch-1'));
    http
      .expectOne('/api/v1/creator/challenges/ch-1/submit-review')
      .flush({ ...MANAGE, status: 'IN_REVIEW' });
    await expect(submitted).resolves.toMatchObject({ status: 'IN_REVIEW' });

    const reviewed = firstValueFrom(service.reviewChallenge('ch-1', true, 'ok'));
    const reviewRequest = http.expectOne('/api/v1/creator/challenges/ch-1/review');
    expect(reviewRequest.request.body).toEqual({ approve: true, note: 'ok' });
    reviewRequest.flush({ ...MANAGE, status: 'APPROVED' });
    await expect(reviewed).resolves.toMatchObject({ status: 'APPROVED' });

    const validated = firstValueFrom(service.validateChallenge('ch-1'));
    http.expectOne('/api/v1/creator/challenges/ch-1/validate').flush(
      {
        challengeId: 'ch-1',
        jobRef: 'job-9',
        status: 'QUEUED',
        expiresAt: '2026-12-12T01:00:00Z',
      },
      { status: 202, statusText: 'Accepted' },
    );
    await expect(validated).resolves.toMatchObject({ status: 'QUEUED' });

    const published = firstValueFrom(service.publishChallenge('ch-1'));
    http
      .expectOne('/api/v1/creator/challenges/ch-1/publish')
      .flush({ ...MANAGE, status: 'PUBLISHED', publishedVersion: 2 });
    await expect(published).resolves.toMatchObject({ status: 'PUBLISHED' });

    const drafts = firstValueFrom(service.listAiDrafts());
    http
      .expectOne('/api/v1/creator/ai-drafts?limit=50')
      .flush([{ id: 'draft-1', kind: 'QUIZ', status: 'DRAFT', challengeId: null, content: {} }]);
    await expect(drafts).resolves.toHaveLength(1);
  });

  it('propaga 503 challenge_execution_disabled e 409 de validação', async () => {
    const submit = firstValueFrom(
      service.submitCode('ch-1', { language: 'JAVA', code: 'x' }, 'idem-2'),
    );
    http
      .expectOne('/api/v1/challenges/ch-1/submissions')
      .flush(
        { title: 'Disabled', status: 503, code: 'challenge_execution_disabled' },
        { status: 503, statusText: 'Service Unavailable' },
      );
    await expect(submit).rejects.toSatisfy(
      (error: unknown) => problemCode(error) === 'challenge_execution_disabled',
    );

    const publish = firstValueFrom(service.publishChallenge('ch-1'));
    http
      .expectOne('/api/v1/creator/challenges/ch-1/publish')
      .flush(
        { title: 'Conflict', status: 409, code: 'challenge_validation_required' },
        { status: 409, statusText: 'Conflict' },
      );
    await expect(publish).rejects.toSatisfy(
      (error: unknown) => problemCode(error) === 'challenge_validation_required',
    );
  });
});
