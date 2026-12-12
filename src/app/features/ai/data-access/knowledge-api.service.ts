import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type { MaterialIndexStatus, ReindexResponse } from './ai.models';

/**
 * Cliente tipado das rotas públicas do knowledge-service via gateway
 * (F04/W06): status de indexação por material e reindexação do criador
 * (202; quota de 3/hora/material responde 429 quota_exceeded).
 */
@Injectable({ providedIn: 'root' })
export class KnowledgeApiService {
  private readonly http = inject(HttpClient);

  getIndexStatus(materialId: string): Observable<MaterialIndexStatus> {
    return this.http.get<MaterialIndexStatus>(
      `/api/v1/materials/${encodeURIComponent(materialId)}/index-status`,
    );
  }

  reindex(materialId: string): Observable<ReindexResponse> {
    return this.http.post<ReindexResponse>(
      `/api/v1/creator/materials/${encodeURIComponent(materialId)}/reindex`,
      null,
    );
  }
}
