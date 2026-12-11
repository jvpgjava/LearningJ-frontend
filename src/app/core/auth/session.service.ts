import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, firstValueFrom, map, of, tap } from 'rxjs';
import { CsrfService } from './csrf.service';
import type { LogoutResponse, SessionResponse, SessionUser } from './models';

export type SessionStatus = 'unknown' | 'anonymous' | 'authenticated';

/**
 * Sessão web via BFF: o cookie de sessão é HttpOnly e fica no servidor; o
 * browser nunca recebe tokens. Login é navegação completa para /bff/login
 * (o BFF redireciona ao IdP); logout é POST /bff/logout com CSRF.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly csrf = inject(CsrfService);
  private readonly document = inject(DOCUMENT);

  readonly status = signal<SessionStatus>('unknown');
  readonly user = signal<SessionUser | null>(null);
  /** Expiração ISO-8601 da sessão devolvida pelo BFF; null quando desconhecida. */
  readonly expiresAt = signal<string | null>(null);
  /** null = ainda não verificado; false = backend inalcançável na última checagem. */
  readonly backendAvailable = signal<boolean | null>(null);

  private restorePromise: Promise<void> | null = null;

  /** Restaura a sessão a partir do cookie. Nunca rejeita. */
  restore(): Promise<void> {
    if (!this.restorePromise) {
      this.restorePromise = firstValueFrom(
        this.http.get<SessionResponse>('/bff/session').pipe(
          tap((body) => {
            this.backendAvailable.set(true);
            if (body?.authenticated === true && body.user) {
              this.status.set('authenticated');
              this.user.set(body.user);
              this.expiresAt.set(body.expiresAt ?? null);
            } else {
              this.markAnonymous();
            }
          }),
          catchError((error: unknown) => {
            // Erro de rede (status 0) indica backend inalcançável; 401/403
            // indicam backend respondendo sem sessão válida.
            this.backendAvailable.set(!(error instanceof HttpErrorResponse) || error.status !== 0);
            this.markAnonymous();
            return of(undefined);
          }),
          map(() => undefined),
        ),
      ).finally(() => {
        this.restorePromise = null;
      });
    }
    return this.restorePromise;
  }

  /** Garante que a sessão já foi verificada ao menos uma vez. */
  ensureLoaded(): Promise<void> {
    return this.status() === 'unknown' ? this.restore() : Promise.resolve();
  }

  isAuthenticated(): boolean {
    return this.status() === 'authenticated';
  }

  login(returnUrl = '/app'): void {
    const url = `/bff/login?returnUrl=${encodeURIComponent(returnUrl)}`;
    this.document.defaultView?.location.assign(url);
  }

  async logout(): Promise<void> {
    const token = await this.csrf.ensureToken();
    let logoutUrl: string | null = null;
    try {
      const body = await firstValueFrom(
        this.http.post<LogoutResponse>('/bff/logout', null, {
          headers: token ? { 'X-CSRF-Token': token } : {},
        }),
      );
      logoutUrl = body?.logoutUrl ?? null;
    } catch {
      // Mesmo sem resposta do BFF, o estado local é limpo; o cookie expira no servidor.
    }
    this.csrf.clear();
    this.markAnonymous();
    if (logoutUrl) {
      this.document.defaultView?.location.assign(logoutUrl);
      return;
    }
    await this.router.navigate(['/entrar']);
  }

  markAnonymous(): void {
    this.status.set('anonymous');
    this.user.set(null);
    this.expiresAt.set(null);
  }
}
