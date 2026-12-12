import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CsrfService } from '../../../core/auth/csrf.service';
import type {
  AiCitation,
  AiConversation,
  AiHistoryPage,
  AiPolicy,
  AiStreamDone,
  AiStreamErrorEvent,
  AiStreamMetadata,
  AiUsage,
  CreateConversationRequest,
  SendMessageRequest,
  UpdateAiPolicyRequest,
} from './ai.models';
import { SseParser, type SseEvent } from './sse-parser';

export interface AiStreamHandlers {
  onMetadata?: (metadata: AiStreamMetadata) => void;
  onDelta?: (text: string) => void;
  onCitation?: (citation: AiCitation) => void;
  onDone?: (done: AiStreamDone) => void;
  onError?: (error: AiStreamErrorEvent) => void;
}

/** Erro HTTP pré-stream (Problem Details) do envio de mensagem ao tutor. */
export class AiHttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null,
    message: string,
  ) {
    super(message);
    this.name = 'AiHttpError';
  }
}

function parseJson<T>(data: string): T | null {
  try {
    return JSON.parse(data) as T;
  } catch {
    return null;
  }
}

/**
 * Cliente tipado do ai-service via gateway (F04/W06). Conversas, histórico,
 * uso e políticas vão pelo HttpClient (cookie HttpOnly + CSRF do
 * interceptor). O envio de mensagem é SSE sobre POST, então usa fetch com
 * streaming: credentials same-origin, header X-CSRF-Token obtido do
 * CsrfService (memória) e AbortSignal para o botão parar — desconectar
 * cancela a geração no backend e marca a resposta INCOMPLETE.
 */
@Injectable({ providedIn: 'root' })
export class AiApiService {
  private readonly http = inject(HttpClient);
  private readonly csrf = inject(CsrfService);

  createConversation(request: CreateConversationRequest): Observable<AiConversation> {
    return this.http.post<AiConversation>('/api/v1/ai/conversations', {
      courseId: request.courseId,
      lessonId: request.lessonId ?? null,
      title: request.title ?? null,
    });
  }

  listConversations(limit = 50): Observable<readonly AiConversation[]> {
    const params = new HttpParams().set('limit', String(limit));
    return this.http.get<readonly AiConversation[]>('/api/v1/ai/conversations', { params });
  }

  getConversation(conversationId: string): Observable<AiConversation> {
    return this.http.get<AiConversation>(
      `/api/v1/ai/conversations/${encodeURIComponent(conversationId)}`,
    );
  }

  deleteConversation(conversationId: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/ai/conversations/${encodeURIComponent(conversationId)}`);
  }

  listMessages(
    conversationId: string,
    options: { limit?: number; cursor?: string | null } = {},
  ): Observable<AiHistoryPage> {
    let params = new HttpParams().set('limit', String(options.limit ?? 20));
    if (options.cursor) {
      params = params.set('cursor', options.cursor);
    }
    return this.http.get<AiHistoryPage>(
      `/api/v1/ai/conversations/${encodeURIComponent(conversationId)}/messages`,
      { params },
    );
  }

  getUsage(): Observable<AiUsage> {
    return this.http.get<AiUsage>('/api/v1/ai/me/usage');
  }

  getPolicy(): Observable<AiPolicy> {
    return this.http.get<AiPolicy>('/api/v1/admin/ai/policies');
  }

  updatePolicy(request: UpdateAiPolicyRequest): Observable<AiPolicy> {
    return this.http.patch<AiPolicy>('/api/v1/admin/ai/policies', request);
  }

  /**
   * Envia a pergunta e consome o stream SSE (metadata → delta+ → citation*
   * → done | error). Erros antes do stream (400/403/404/429/503) lançam
   * AiHttpError com o Problem Details; abortar o signal rejeita com
   * AbortError e cancela a geração no servidor.
   */
  async streamMessage(
    conversationId: string,
    request: SendMessageRequest,
    handlers: AiStreamHandlers,
    signal: AbortSignal,
  ): Promise<void> {
    const token = await this.csrf.ensureToken();
    const response = await fetch(
      `/api/v1/ai/conversations/${encodeURIComponent(conversationId)}/messages`,
      {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
          ...(token ? { 'X-CSRF-Token': token } : {}),
        },
        body: JSON.stringify({
          content: request.content,
          action: request.action ?? null,
          idempotencyKey: request.idempotencyKey ?? null,
        }),
        signal,
      },
    );
    if (!response.ok) {
      throw await this.toHttpError(response);
    }
    if (!response.body) {
      throw new AiHttpError(response.status, null, 'Resposta do tutor sem corpo de stream.');
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const parser = new SseParser();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        for (const event of parser.push(decoder.decode(value, { stream: true }))) {
          this.dispatch(event, handlers);
        }
      }
      for (const event of parser.push(decoder.decode())) {
        this.dispatch(event, handlers);
      }
      for (const event of parser.flush()) {
        this.dispatch(event, handlers);
      }
    } finally {
      reader.releaseLock();
    }
  }

  private dispatch(event: SseEvent, handlers: AiStreamHandlers): void {
    if (event.event === 'metadata') {
      const metadata = parseJson<AiStreamMetadata>(event.data);
      if (metadata) {
        handlers.onMetadata?.(metadata);
      }
    } else if (event.event === 'delta') {
      const delta = parseJson<{ text?: unknown }>(event.data);
      if (delta && typeof delta.text === 'string') {
        handlers.onDelta?.(delta.text);
      }
    } else if (event.event === 'citation') {
      const citation = parseJson<AiCitation>(event.data);
      if (citation) {
        handlers.onCitation?.(citation);
      }
    } else if (event.event === 'done') {
      const done = parseJson<AiStreamDone>(event.data);
      if (done) {
        handlers.onDone?.(done);
      }
    } else if (event.event === 'error') {
      const error = parseJson<AiStreamErrorEvent>(event.data);
      handlers.onError?.(
        error ?? { code: 'internal_error', message: 'Erro durante a resposta do tutor.' },
      );
    }
  }

  private async toHttpError(response: Response): Promise<AiHttpError> {
    let code: string | null = null;
    let message = `Falha na requisição (HTTP ${response.status}).`;
    try {
      const body = (await response.json()) as {
        detail?: unknown;
        title?: unknown;
        code?: unknown;
      };
      if (typeof body.code === 'string') {
        code = body.code;
      }
      if (typeof body.detail === 'string' && body.detail) {
        message = body.detail;
      } else if (typeof body.title === 'string' && body.title) {
        message = body.title;
      }
    } catch {
      // Corpo não-JSON: mantém a mensagem genérica com o status.
    }
    if (code === 'quota_exceeded') {
      message = 'Limite diário de IA excedido. Tente novamente amanhã.';
    } else if (code === 'queue_full') {
      message = 'Fila do tutor cheia. Aguarde alguns instantes e tente novamente.';
    }
    return new AiHttpError(response.status, code, message);
  }
}
