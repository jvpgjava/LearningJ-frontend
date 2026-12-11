import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type { CertificateResponse, VerificationResponse } from './assessment.models';

/**
 * Cliente tipado de certificados (E08). O PDF é gerado no servidor e
 * baixado como blob; a verificação por código é pública (sem autenticação)
 * e devolve o mínimo: validade, estado, título do curso só com opt-in e
 * data de emissão — nunca e-mail ou dados do aluno.
 */
@Injectable({ providedIn: 'root' })
export class CertificateApiService {
  private readonly http = inject(HttpClient);

  listMyCertificates(): Observable<readonly CertificateResponse[]> {
    return this.http.get<readonly CertificateResponse[]>('/api/v1/me/certificates');
  }

  getMyCertificate(certificateId: string): Observable<CertificateResponse> {
    return this.http.get<CertificateResponse>(
      `/api/v1/me/certificates/${encodeURIComponent(certificateId)}`,
    );
  }

  downloadCertificate(certificateId: string): Observable<Blob> {
    return this.http.get(`/api/v1/me/certificates/${encodeURIComponent(certificateId)}/download`, {
      responseType: 'blob',
    });
  }

  setShared(certificateId: string, shared: boolean): Observable<CertificateResponse> {
    return this.http.post<CertificateResponse>(
      `/api/v1/me/certificates/${encodeURIComponent(certificateId)}/share`,
      { shared },
    );
  }

  revokeCertificate(certificateId: string, reason?: string): Observable<CertificateResponse> {
    return this.http.post<CertificateResponse>(
      `/api/v1/creator/certificates/${encodeURIComponent(certificateId)}/revoke`,
      reason === undefined ? {} : { reason },
    );
  }

  verifyCertificate(code: string): Observable<VerificationResponse> {
    return this.http.get<VerificationResponse>(
      `/api/v1/certificates/verify/${encodeURIComponent(code)}`,
    );
  }
}
