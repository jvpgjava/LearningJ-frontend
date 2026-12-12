import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { KnowledgeApiService } from './knowledge-api.service';

describe('KnowledgeApiService', () => {
  let service: KnowledgeApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(KnowledgeApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('consulta o index-status real do knowledge-service', async () => {
    const status = firstValueFrom(service.getIndexStatus('mat-1'));
    const request = http.expectOne('/api/v1/materials/mat-1/index-status');
    expect(request.request.method).toBe('GET');
    request.flush({
      materialId: 'mat-1',
      courseId: 'course-1',
      revision: 2,
      state: 'INDEXED',
      jobStatus: 'INDEXED',
      attempt: 1,
      failureCode: null,
      chunkCount: 12,
      modelVersion: 'deterministic-hash-v1',
      updatedAt: '2026-12-11T00:00:00Z',
    });
    await expect(status).resolves.toMatchObject({ state: 'INDEXED', chunkCount: 12 });
  });

  it('reindexa via POST do criador e devolve o job 202', async () => {
    const reindex = firstValueFrom(service.reindex('mat-1'));
    const request = http.expectOne('/api/v1/creator/materials/mat-1/reindex');
    expect(request.request.method).toBe('POST');
    request.flush(
      {
        jobId: 'job-1',
        materialId: 'mat-1',
        revision: 3,
        status: 'RECEIVED',
        statusUrl: '/api/v1/materials/mat-1/index-status',
      },
      { status: 202, statusText: 'Accepted' },
    );
    await expect(reindex).resolves.toMatchObject({ jobId: 'job-1', revision: 3 });
  });
});
