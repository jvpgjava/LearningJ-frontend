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

const KNOWN_CODE_MESSAGES: Readonly<Record<string, string>> = {
  quota_exceeded: 'Limite diário de IA excedido. Tente novamente amanhã.',
  queue_full: 'Fila cheia no momento. Aguarde alguns instantes e tente novamente.',
  submission_queue_full: 'Fila de submissões cheia. Aguarde e tente novamente.',
  idempotency_conflict:
    'Esta chave de idempotência já foi usada com outro pedido. Recarregue e tente de novo.',
  invalid_job_state: 'O job não está em um estado que permite esta ação. Atualize a lista.',
  invalid_challenge_state:
    'O desafio não está em um estado que permite esta ação. Atualize a página.',
  education_import_unavailable:
    'Importação indisponível: o serviço de educação não respondeu. Nada foi publicado.',
  challenge_execution_disabled:
    'Execução de código desativada: o runner ainda não foi validado (gate R04). Nada foi executado.',
  challenge_validation_required: 'Publicação exige validação aprovada da versão atual no runner.',
  invalid_generation_output: 'A geração produziu saída fora do formato esperado e falhou.',
  theme_slug_taken: 'Já existe um tema com esse slug. Escolha outro.',
  validation_failed: 'Dados inválidos. Revise os campos e tente novamente.',
  provider_unavailable: 'Provedor de IA indisponível no momento. Tente novamente depois.',
};

/** Mensagem honesta por `code` conhecido; senão o Problem Details genérico. */
export function friendlyProblemMessage(error: unknown): string {
  const code = problemCode(error);
  if (code && KNOWN_CODE_MESSAGES[code]) {
    return KNOWN_CODE_MESSAGES[code];
  }
  if (error instanceof HttpErrorResponse && error.status === 404) {
    return 'Recurso não encontrado. Se a rota acabou de ser lançada, ela pode ainda não estar publicada no gateway.';
  }
  return problemMessage(error);
}
