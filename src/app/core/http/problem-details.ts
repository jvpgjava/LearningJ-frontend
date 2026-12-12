import { HttpErrorResponse } from '@angular/common/http';

interface ProblemDetailsBody {
  title?: string;
  detail?: string;
  status?: number;
  code?: string;
  traceId?: string;
}

/** `code` estável do Problem Details (ex.: quota_exceeded), ou null. */
export function problemCode(error: unknown): string | null {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as ProblemDetailsBody | string | null;
    if (body && typeof body === 'object' && typeof body.code === 'string') {
      return body.code;
    }
  }
  return null;
}

/** Mensagem legível de um erro HTTP, preferindo RFC 9457 Problem Details. */
export function problemMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'Serviço indisponível. Verifique sua conexão e tente novamente.';
    }
    const body = error.error as ProblemDetailsBody | string | null;
    if (body && typeof body === 'object') {
      const detail = typeof body.detail === 'string' ? body.detail : null;
      const title = typeof body.title === 'string' ? body.title : null;
      if (detail) {
        return detail;
      }
      if (title) {
        return title;
      }
    }
    if (error.status === 401) {
      return 'Sua sessão expirou. Entre novamente.';
    }
    if (error.status === 403) {
      return 'Você não tem permissão para esta ação.';
    }
    if (error.status === 404) {
      return 'Recurso não encontrado.';
    }
    if (error.status === 429) {
      return 'Muitas tentativas. Aguarde e tente novamente.';
    }
    return `Falha na requisição (HTTP ${error.status}).`;
  }
  return 'Ocorreu um erro inesperado.';
}
