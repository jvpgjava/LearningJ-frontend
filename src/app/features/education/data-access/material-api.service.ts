import {
  HttpBackend,
  HttpClient,
  HttpEvent,
  HttpEventType,
  HttpHeaders,
} from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { concat, EMPTY, from, map, mergeMap, Observable, of, switchMap } from 'rxjs';
import { sha256Hex } from './sha256';
import type { DownloadResponse, Material, UploadInitiated } from './education.models';

export type MaterialUploadEvent =
  | { kind: 'hashing' }
  | { kind: 'uploading'; percent: number }
  | { kind: 'confirming' }
  | { kind: 'done'; material: Material };

/**
 * Cliente tipado de materiais (E03). Fluxo real de upload direto ao storage:
 * 1) calcula SHA-256 do arquivo no navegador; 2) POST /materials/uploads
 * devolve a URL assinada HMAC (30 min); 3) PUT do arquivo na URL assinada;
 * 4) POST /materials/{id}/complete com checksum + tamanho → QUARANTINED.
 * O PUT vai direto ao storage (outra origem), por isso usa um HttpClient
 * construído sobre o HttpBackend cru: sem interceptors, sem cookie de sessão
 * e sem header CSRF. Arquivo em quarentena nunca é servido; download só
 * vale para VALIDATED (o backend nega os demais).
 */
@Injectable({ providedIn: 'root' })
export class MaterialApiService {
  private readonly http = inject(HttpClient);
  private readonly storageHttp = new HttpClient(inject(HttpBackend));

  initiateUpload(
    courseId: string,
    file: File,
    options: { license?: string; indexEligible?: boolean } = {},
  ): Observable<UploadInitiated> {
    return this.initiateUploadWithChecksum(courseId, file, options).pipe(
      map(({ initiated }) => initiated),
    );
  }

  putToSignedUrl(uploadUrl: string, file: File): Observable<HttpEvent<unknown>> {
    return this.storageHttp.put(uploadUrl, file, {
      headers: new HttpHeaders({ 'Content-Type': file.type }),
      reportProgress: true,
      observe: 'events',
    });
  }

  completeUpload(
    materialId: string,
    request: { checksumSha256: string; sizeBytes: number },
  ): Observable<Material> {
    return this.http.post<Material>(
      `/api/v1/materials/${encodeURIComponent(materialId)}/complete`,
      request,
    );
  }

  /**
   * Orquestra o upload completo e emite o progresso: `hashing` antes de
   * iniciar, `uploading` com a porcentagem do PUT, `confirming` antes do
   * complete e `done` com o material em QUARANTINED.
   */
  uploadMaterial(
    courseId: string,
    file: File,
    options: { license?: string; indexEligible?: boolean } = {},
  ): Observable<MaterialUploadEvent> {
    return concat(
      of({ kind: 'hashing' } as MaterialUploadEvent),
      this.initiateUploadWithChecksum(courseId, file, options).pipe(
        switchMap(({ checksum, initiated }) =>
          this.putToSignedUrl(initiated.uploadUrl, file).pipe(
            mergeMap((event) => {
              if (event.type === HttpEventType.UploadProgress) {
                const total = event.total ?? file.size;
                const percent = total > 0 ? Math.round((100 * event.loaded) / total) : 0;
                return of({ kind: 'uploading', percent } as MaterialUploadEvent);
              }
              if (event.type === HttpEventType.Response) {
                return concat(
                  of({ kind: 'confirming' } as MaterialUploadEvent),
                  this.completeUpload(initiated.materialId, {
                    checksumSha256: checksum,
                    sizeBytes: file.size,
                  }).pipe(map((material) => ({ kind: 'done', material }) as MaterialUploadEvent)),
                );
              }
              return EMPTY;
            }),
          ),
        ),
      ),
    );
  }

  revokeMaterial(materialId: string): Observable<Material> {
    return this.http.post<Material>(
      `/api/v1/materials/${encodeURIComponent(materialId)}/revoke`,
      null,
    );
  }

  updateMaterial(
    materialId: string,
    request: { license?: string | null; indexEligible?: boolean },
  ): Observable<Material> {
    return this.http.patch<Material>(
      `/api/v1/materials/${encodeURIComponent(materialId)}`,
      request,
    );
  }

  listCourseMaterials(courseId: string): Observable<readonly Material[]> {
    return this.http.get<readonly Material[]>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/materials`,
    );
  }

  requestDownload(materialId: string): Observable<DownloadResponse> {
    return this.http.get<DownloadResponse>(
      `/api/v1/materials/${encodeURIComponent(materialId)}/download`,
    );
  }

  private initiateUploadWithChecksum(
    courseId: string,
    file: File,
    options: { license?: string; indexEligible?: boolean },
  ): Observable<{ checksum: string; initiated: UploadInitiated }> {
    return from(sha256Hex(file)).pipe(
      switchMap((checksum) =>
        this.http
          .post<UploadInitiated>('/api/v1/materials/uploads', {
            courseId,
            fileName: file.name,
            sizeBytes: file.size,
            mimeType: file.type,
            checksumSha256: checksum,
            license: options.license ?? null,
            indexEligible: options.indexEligible ?? false,
          })
          .pipe(map((initiated) => ({ checksum, initiated }))),
      ),
    );
  }
}
