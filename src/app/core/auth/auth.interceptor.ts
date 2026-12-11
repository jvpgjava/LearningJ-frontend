import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { CsrfService } from './csrf.service';
import { SessionService } from './session.service';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Envia o cookie de sessão em toda chamada same-origin (withCredentials) e
 * o header CSRF nas mutações. 401 de uma sessão antes autenticada invalida
 * o estado local e leva a /entrar; 401 na checagem de sessão não redireciona
 * (visitante anônimo na landing não deve ser expulso para o login).
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const csrf = inject(CsrfService);
  const session = inject(SessionService);
  const router = inject(Router);

  const withCredentials = request.clone({ withCredentials: true });
  const isSessionCheck = request.url === '/bff/session' || request.url === '/bff/csrf';

  const proceed = () => {
    if (!MUTATING_METHODS.has(request.method)) {
      return next(withCredentials);
    }
    const cached = csrf.token();
    if (cached) {
      return next(withCredentials.clone({ setHeaders: { 'X-CSRF-Token': cached } }));
    }
    return from(csrf.ensureToken()).pipe(
      switchMap((token) =>
        next(
          token
            ? withCredentials.clone({ setHeaders: { 'X-CSRF-Token': token } })
            : withCredentials,
        ),
      ),
    );
  };

  return proceed().pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        const wasAuthenticated = session.isAuthenticated();
        session.markAnonymous();
        csrf.clear();
        if (wasAuthenticated && !isSessionCheck && !router.url.startsWith('/entrar')) {
          void router.navigate(['/entrar'], {
            queryParams: { returnUrl: router.url },
          });
        }
      }
      return throwError(() => error);
    }),
  );
};
