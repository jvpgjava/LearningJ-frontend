import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, map } from 'rxjs';
import type { CsrfResponse } from './models';

/**
 * Token CSRF do BFF, mantido somente em memória. Nunca vai para
 * localStorage/sessionStorage. Obtido em GET /bff/csrf e enviado no header
 * X-CSRF-Token das requisições mutáveis pelo interceptor.
 */
@Injectable({ providedIn: 'root' })
export class CsrfService {
  private readonly http = inject(HttpClient);

  readonly token = signal<string | null>(null);

  async ensureToken(): Promise<string | null> {
    const current = this.token();
    if (current) {
      return current;
    }
    try {
      const response = await firstValueFrom(
        this.http.get<CsrfResponse>('/bff/csrf').pipe(map((body) => body?.csrfToken ?? null)),
      );
      if (response) {
        this.token.set(response);
      }
      return response;
    } catch {
      return null;
    }
  }

  clear(): void {
    this.token.set(null);
  }
}
