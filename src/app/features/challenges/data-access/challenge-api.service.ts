import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  ChallengeHint,
  ImportedDraft,
  ManageChallenge,
  PublicChallenge,
  SaveChallengeRequest,
  Submission,
  SubmitCodeRequest,
  ValidateChallengeResponse,
} from './challenge.models';

/**
 * Cliente tipado de desafios (F05/E09) via gateway. Catálogo/detalhe do
 * aluno só trazem desafios PUBLISHED sem testes ocultos nem solução;
 * gestão exige challenge:manage. Com executionEnabled=false (gate R04),
 * validate/publish/submissões respondem 503 challenge_execution_disabled
 * e a UI exibe isso sem fingir resultado. Rotas do gateway ainda não
 * publicadas aparecem como 404/indisponibilidade, nunca como sucesso.
 */
@Injectable({ providedIn: 'root' })
export class ChallengeApiService {
  private readonly http = inject(HttpClient);

  listChallenges(limit = 50): Observable<readonly PublicChallenge[]> {
    const params = new HttpParams().set('limit', String(limit));
    return this.http.get<readonly PublicChallenge[]>('/api/v1/challenges', { params });
  }

  getChallenge(challengeId: string): Observable<PublicChallenge> {
    return this.http.get<PublicChallenge>(`/api/v1/challenges/${encodeURIComponent(challengeId)}`);
  }

  getHint(challengeId: string, level: number): Observable<ChallengeHint> {
    return this.http.get<ChallengeHint>(
      `/api/v1/challenges/${encodeURIComponent(challengeId)}/hints/${level}`,
    );
  }

  submitCode(
    challengeId: string,
    request: SubmitCodeRequest,
    idempotencyKey: string,
  ): Observable<Submission> {
    const headers = new HttpHeaders({ 'Idempotency-Key': idempotencyKey });
    return this.http.post<Submission>(
      `/api/v1/challenges/${encodeURIComponent(challengeId)}/submissions`,
      { language: request.language, code: request.code },
      { headers },
    );
  }

  listSubmissions(limit = 50): Observable<readonly Submission[]> {
    const params = new HttpParams().set('limit', String(limit));
    return this.http.get<readonly Submission[]>('/api/v1/submissions', { params });
  }

  getSubmission(submissionId: string): Observable<Submission> {
    return this.http.get<Submission>(`/api/v1/submissions/${encodeURIComponent(submissionId)}`);
  }

  listMyChallenges(limit = 50): Observable<readonly ManageChallenge[]> {
    const params = new HttpParams().set('limit', String(limit));
    return this.http.get<readonly ManageChallenge[]>('/api/v1/creator/challenges', { params });
  }

  getMyChallenge(challengeId: string): Observable<ManageChallenge> {
    return this.http.get<ManageChallenge>(
      `/api/v1/creator/challenges/${encodeURIComponent(challengeId)}`,
    );
  }

  createChallenge(request: SaveChallengeRequest): Observable<ManageChallenge> {
    return this.http.post<ManageChallenge>('/api/v1/creator/challenges', request);
  }

  updateChallenge(challengeId: string, request: SaveChallengeRequest): Observable<ManageChallenge> {
    return this.http.put<ManageChallenge>(
      `/api/v1/creator/challenges/${encodeURIComponent(challengeId)}`,
      request,
    );
  }

  submitForReview(challengeId: string): Observable<ManageChallenge> {
    return this.http.post<ManageChallenge>(
      `/api/v1/creator/challenges/${encodeURIComponent(challengeId)}/submit-review`,
      {},
    );
  }

  reviewChallenge(
    challengeId: string,
    approve: boolean,
    note?: string | null,
  ): Observable<ManageChallenge> {
    return this.http.post<ManageChallenge>(
      `/api/v1/creator/challenges/${encodeURIComponent(challengeId)}/review`,
      { approve, note: note ?? null },
    );
  }

  validateChallenge(challengeId: string): Observable<ValidateChallengeResponse> {
    return this.http.post<ValidateChallengeResponse>(
      `/api/v1/creator/challenges/${encodeURIComponent(challengeId)}/validate`,
      {},
    );
  }

  publishChallenge(challengeId: string): Observable<ManageChallenge> {
    return this.http.post<ManageChallenge>(
      `/api/v1/creator/challenges/${encodeURIComponent(challengeId)}/publish`,
      {},
    );
  }

  listAiDrafts(limit = 50): Observable<readonly ImportedDraft[]> {
    const params = new HttpParams().set('limit', String(limit));
    return this.http.get<readonly ImportedDraft[]>('/api/v1/creator/ai-drafts', { params });
  }
}
