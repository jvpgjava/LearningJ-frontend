import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  ArenaHintContent,
  ArenaHintRequest,
  ArenaResponse,
  ArenaReviewContent,
  ArenaReviewRequest,
  CreateGenerationRequest,
  GenerationJob,
  ReviewGenerationRequest,
} from './generation.models';

/**
 * Cliente tipado de gerações e Code Arena IA (F05/A05-A06) via gateway.
 * Gerações/revisões exigem ai:generate no backend; dicas são do aluno
 * autenticado. Erros são Problem Details (403, 409 idempotency_conflict /
 * invalid_job_state, 429 quota_exceeded, 503 queue_full /
 * education_import_unavailable) — a UI exibe, nunca mocka sucesso. Se as
 * rotas do gateway ainda não estiverem publicadas, o 404 aparece como
 * indisponibilidade honesta.
 */
@Injectable({ providedIn: 'root' })
export class GenerationApiService {
  private readonly http = inject(HttpClient);

  createGeneration(
    request: CreateGenerationRequest,
    idempotencyKey: string,
  ): Observable<GenerationJob> {
    const headers = new HttpHeaders({ 'Idempotency-Key': idempotencyKey });
    return this.http.post<GenerationJob>(
      '/api/v1/ai/generations',
      {
        kind: request.kind,
        topic: request.topic,
        difficulty: request.difficulty ?? null,
        language: request.language ?? null,
      },
      { headers },
    );
  }

  listGenerations(limit = 50): Observable<readonly GenerationJob[]> {
    const params = new HttpParams().set('limit', String(limit));
    return this.http.get<readonly GenerationJob[]>('/api/v1/ai/generations', { params });
  }

  getGeneration(jobId: string): Observable<GenerationJob> {
    return this.http.get<GenerationJob>(`/api/v1/ai/generations/${encodeURIComponent(jobId)}`);
  }

  cancelGeneration(jobId: string): Observable<GenerationJob> {
    return this.http.post<GenerationJob>(
      `/api/v1/ai/generations/${encodeURIComponent(jobId)}/cancel`,
      {},
    );
  }

  reviewGeneration(jobId: string, request: ReviewGenerationRequest): Observable<GenerationJob> {
    return this.http.post<GenerationJob>(
      `/api/v1/ai/generations/${encodeURIComponent(jobId)}/review`,
      { approve: request.approve, note: request.note ?? null },
    );
  }

  importGeneration(jobId: string): Observable<GenerationJob> {
    return this.http.post<GenerationJob>(
      `/api/v1/ai/generations/${encodeURIComponent(jobId)}/import`,
      {},
    );
  }

  requestHint(request: ArenaHintRequest): Observable<ArenaResponse<ArenaHintContent>> {
    return this.http.post<ArenaResponse<ArenaHintContent>>('/api/v1/ai/code-arena/hints', {
      statement: request.statement,
      level: request.level,
      studentCode: request.studentCode ?? null,
    });
  }

  requestReview(request: ArenaReviewRequest): Observable<ArenaResponse<ArenaReviewContent>> {
    return this.http.post<ArenaResponse<ArenaReviewContent>>('/api/v1/ai/code-arena/reviews', {
      language: request.language ?? null,
      code: request.code,
      statement: request.statement ?? null,
    });
  }
}
