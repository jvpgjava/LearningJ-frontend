/**
 * Modelos de geração estruturada e Code Arena IA (F05/A05-A06), espelhados
 * no OpenAPI do ai-service (GenerationJobResponse/ArenaResponse). Conteúdo e
 * gabarito só vêm no detalhe do dono; a listagem e o 202 não os trazem.
 */

export type GenerationKind =
  'QUIZ' | 'LESSON_DRAFT' | 'FLASHCARDS' | 'SUMMARY' | 'STUDY_PLAN' | 'CHALLENGE';

export const GENERATION_KIND_LABELS: Record<GenerationKind, string> = {
  QUIZ: 'Questões',
  LESSON_DRAFT: 'Rascunho de aula',
  FLASHCARDS: 'Flashcards',
  SUMMARY: 'Resumo',
  STUDY_PLAN: 'Plano de estudo',
  CHALLENGE: 'Desafio de programação',
};

export type GenerationStatus =
  | 'QUEUED'
  | 'RUNNING'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'IMPORTED'
  | 'FAILED'
  | 'CANCELLED';

export const GENERATION_STATUS_LABELS: Record<GenerationStatus, string> = {
  QUEUED: 'Na fila',
  RUNNING: 'Gerando',
  PENDING_REVIEW: 'Aguardando revisão',
  APPROVED: 'Aprovado',
  REJECTED: 'Rejeitado',
  IMPORTED: 'Importado como rascunho',
  FAILED: 'Falhou',
  CANCELLED: 'Cancelado',
};

export type GenerationDifficulty = 'EASY' | 'MEDIUM' | 'HARD';

export interface GenerationAnswerKeyEntry {
  index: number;
  correctIndex: number;
  explanation: string;
}

export interface GenerationJob {
  id: string;
  kind: GenerationKind;
  status: GenerationStatus;
  topic: string;
  difficulty: GenerationDifficulty | null;
  language: string | null;
  promptVersion: string;
  provider: string | null;
  model: string | null;
  fallback: boolean;
  content?: Record<string, unknown> | null;
  answerKey?: readonly GenerationAnswerKeyEntry[] | null;
  errorCode?: string | null;
  importedId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateGenerationRequest {
  kind: GenerationKind;
  topic: string;
  difficulty?: GenerationDifficulty | null;
  language?: string | null;
}

export interface ReviewGenerationRequest {
  approve: boolean;
  note?: string | null;
}

export function isGenerationInProgress(status: GenerationStatus): boolean {
  return status === 'QUEUED' || status === 'RUNNING';
}

export interface ArenaResponse<TContent> {
  provider: string;
  model: string;
  fallback: boolean;
  content: TContent;
}

export interface ArenaHintRequest {
  statement: string;
  level: 1 | 2 | 3;
  studentCode?: string | null;
}

export interface ArenaHintContent {
  hint: string;
  level: number;
}

export interface ArenaReviewRequest {
  language?: string | null;
  code: string;
  statement?: string | null;
}

export interface ArenaReviewContent {
  summary: string;
  issues: readonly string[];
  suggestions: readonly string[];
  complexity: string;
}
