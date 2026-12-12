/**
 * Modelos de IA (F04/W06), espelhados nos DTOs reais do ai-service
 * (AiResponses/AiRequests) e do knowledge-service (IndexStatusResponse/
 * ReindexResponse) e nos OpenAPI dos dois serviços. Campos anuláveis no
 * backend são `| null` aqui. Não existem endpoints de geração (A05/F05).
 */

export type ConversationStatus = 'ACTIVE' | 'DELETED';

export interface AiConversation {
  id: string;
  courseId: string;
  lessonId: string | null;
  title: string | null;
  status: ConversationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateConversationRequest {
  courseId: string;
  lessonId?: string | null;
  title?: string | null;
}

export interface AiCitation {
  citationId: string;
  materialId: string;
  revision: number;
  locator: string;
  revoked: boolean;
}

export type AiMessageRole = 'USER' | 'ASSISTANT';
export type AiMessageStatus = 'COMPLETED' | 'INCOMPLETE' | 'FAILED';

export interface AiMessage {
  id: string;
  role: AiMessageRole;
  content: string;
  status: AiMessageStatus;
  provider: string | null;
  model: string | null;
  citations: readonly AiCitation[];
  createdAt: string;
}

export interface AiHistoryPage {
  messages: readonly AiMessage[];
  nextCursor: string | null;
}

export type AiAction = 'ASK' | 'EXPLAIN' | 'SUMMARIZE' | 'EXAMPLE';

export const AI_ACTION_LABELS: Record<AiAction, string> = {
  ASK: 'Perguntar',
  EXPLAIN: 'Explicar',
  SUMMARIZE: 'Resumir',
  EXAMPLE: 'Dar exemplo',
};

export const MAX_MESSAGE_LENGTH = 4000;

export interface SendMessageRequest {
  content: string;
  action?: AiAction;
  idempotencyKey?: string;
}

export interface AiStreamMetadata {
  conversationId: string;
  userMessageId: string;
  provider: string;
  model: string;
  fallback: boolean;
  sourceCount: number;
  replayed: boolean;
}

export interface AiStreamDone {
  assistantMessageId: string;
  status: AiMessageStatus;
  promptTokens: number;
  completionTokens: number;
  estimatedCostMicros: number;
}

export interface AiStreamErrorEvent {
  code: string;
  message: string;
}

export interface AiUsage {
  periodStart: string;
  periodEnd: string;
  requestsUsed: number;
  requestBudget: number;
  tokensUsed: number;
  tokenBudget: number;
  estimatedCostMicros: number;
  provider: string;
  model: string;
  fallback: boolean;
}

export interface AiPolicy {
  dailyTokenBudget: number;
  dailyRequestBudget: number;
  maxConcurrentPerUser: number;
  maxOutputTokens: number;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface UpdateAiPolicyRequest {
  dailyTokenBudget: number;
  dailyRequestBudget: number;
  maxConcurrentPerUser: number;
  maxOutputTokens: number;
}

export type IndexState =
  'NOT_INDEXED' | 'RECEIVED' | 'EXTRACTING' | 'EMBEDDING' | 'INDEXED' | 'FAILED' | 'REVOKED';

export const INDEX_STATE_LABELS: Record<IndexState, string> = {
  NOT_INDEXED: 'Não indexado',
  RECEIVED: 'Recebido',
  EXTRACTING: 'Extraindo texto',
  EMBEDDING: 'Gerando embeddings',
  INDEXED: 'Indexado',
  FAILED: 'Falhou',
  REVOKED: 'Revogado',
};

export interface MaterialIndexStatus {
  materialId: string;
  courseId: string;
  revision: number | null;
  state: IndexState;
  jobStatus: string | null;
  attempt: number | null;
  failureCode: string | null;
  chunkCount: number;
  modelVersion: string | null;
  updatedAt: string | null;
}

export interface ReindexResponse {
  jobId: string;
  materialId: string;
  revision: number;
  status: string;
  statusUrl: string;
}

export function isIndexingInProgress(state: IndexState): boolean {
  return state === 'RECEIVED' || state === 'EXTRACTING' || state === 'EMBEDDING';
}
