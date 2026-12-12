/**
 * Modelos de desafios/submissões (F05/E09), espelhados no OpenAPI do
 * education-service. A visão do aluno (PublicChallenge) nunca traz
 * hiddenTests nem referenceSolution; o conteúdo completo só existe na
 * gestão (ManageChallenge, permissão challenge:manage).
 */

export type ChallengeDifficulty = 'EASY' | 'MEDIUM' | 'HARD';

export const CHALLENGE_DIFFICULTY_LABELS: Record<ChallengeDifficulty, string> = {
  EASY: 'Fácil',
  MEDIUM: 'Médio',
  HARD: 'Difícil',
};

export type ChallengeLanguage = 'JAVA';

export interface ChallengeExample {
  input: string;
  output: string;
  explanation?: string | null;
}

export interface ChallengeTestCase {
  name: string;
  input: string;
  expectedOutput: string;
}

export interface PublicChallenge {
  id: string;
  status: 'PUBLISHED';
  version: number;
  title: string;
  difficulty: ChallengeDifficulty;
  tags?: readonly string[];
  objectives?: readonly string[];
  statement: string;
  constraints?: readonly string[];
  inputContract?: string;
  outputContract?: string;
  examples?: readonly ChallengeExample[];
  starterCode?: Readonly<Record<string, string>>;
  publicTests?: readonly ChallengeTestCase[];
  expectedComplexity?: string;
  hintsCount?: number;
  timeLimitMs?: number;
  memoryLimitMb?: number;
  maxCodeBytes?: number;
  executionEnabled: boolean;
}

export interface ChallengeHint {
  challengeId: string;
  level: number;
  hint: string;
}

export interface ChallengeContent {
  title: string;
  difficulty: ChallengeDifficulty;
  tags: readonly string[];
  objectives: readonly string[];
  statement: string;
  constraints: readonly string[];
  inputContract: string;
  outputContract: string;
  examples: readonly ChallengeExample[];
  starterCode: Readonly<Record<string, string>>;
  referenceSolution: { language: ChallengeLanguage; code: string };
  publicTests: readonly ChallengeTestCase[];
  hiddenTests: readonly ChallengeTestCase[];
  expectedComplexity: string;
  hints: readonly string[];
  rationale: string;
}

export type ManageChallengeStatus = 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED' | 'PUBLISHED';
export type ValidationStatus = 'NOT_VALIDATED' | 'PENDING' | 'PASSED' | 'FAILED';

export const MANAGE_CHALLENGE_STATUS_LABELS: Record<ManageChallengeStatus, string> = {
  DRAFT: 'Rascunho',
  IN_REVIEW: 'Em revisão',
  APPROVED: 'Aprovado',
  REJECTED: 'Rejeitado',
  PUBLISHED: 'Publicado',
};

export const VALIDATION_STATUS_LABELS: Record<ValidationStatus, string> = {
  NOT_VALIDATED: 'Não validado',
  PENDING: 'Validação pendente',
  PASSED: 'Validação aprovada',
  FAILED: 'Validação falhou',
};

export interface ManageChallenge {
  id: string;
  ownerId: string;
  status: ManageChallengeStatus;
  version: number;
  publishedVersion?: number | null;
  validationStatus: ValidationStatus;
  validatedVersion?: number | null;
  content: ChallengeContent;
  timeLimitMs?: number;
  memoryLimitMb?: number;
  maxCodeBytes?: number;
  executionEnabled: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface SaveChallengeRequest {
  content: ChallengeContent;
  timeLimitMs?: number | null;
  memoryLimitMb?: number | null;
  maxCodeBytes?: number | null;
}

export interface ValidateChallengeResponse {
  challengeId: string;
  jobRef: string;
  status: 'QUEUED';
  expiresAt: string;
}

export type SubmissionStatus = 'QUEUED' | 'RUNNING' | 'COMPLETED';
export type SubmissionVerdict =
  | 'ACCEPTED'
  | 'WRONG_ANSWER'
  | 'COMPILE_ERROR'
  | 'RUNTIME_ERROR'
  | 'TIME_LIMIT'
  | 'MEMORY_LIMIT'
  | 'INTERNAL_ERROR';

export const SUBMISSION_STATUS_LABELS: Record<SubmissionStatus, string> = {
  QUEUED: 'Na fila',
  RUNNING: 'Executando',
  COMPLETED: 'Concluída',
};

export const SUBMISSION_VERDICT_LABELS: Record<SubmissionVerdict, string> = {
  ACCEPTED: 'Aceita',
  WRONG_ANSWER: 'Resposta incorreta',
  COMPILE_ERROR: 'Erro de compilação',
  RUNTIME_ERROR: 'Erro de execução',
  TIME_LIMIT: 'Tempo limite excedido',
  MEMORY_LIMIT: 'Memória limite excedida',
  INTERNAL_ERROR: 'Erro interno',
};

export interface PublicTestResult {
  name: string;
  passed: boolean;
  hidden: boolean;
}

export interface Submission {
  id: string;
  challengeId: string;
  challengeVersion: number;
  language: ChallengeLanguage;
  code?: string;
  status: SubmissionStatus;
  verdict?: SubmissionVerdict | null;
  stdout?: string | null;
  stderr?: string | null;
  runtimeMs?: number | null;
  memoryKb?: number | null;
  publicTestResults?: readonly PublicTestResult[];
  hiddenTestsPassed?: number;
  hiddenTestsTotal?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SubmitCodeRequest {
  language: ChallengeLanguage;
  code: string;
}

export type ImportedDraftKind =
  'QUIZ' | 'LESSON_DRAFT' | 'FLASHCARDS' | 'SUMMARY' | 'STUDY_PLAN' | 'CHALLENGE';

export interface ImportedDraft {
  id: string;
  kind: ImportedDraftKind;
  status: 'DRAFT';
  challengeId?: string | null;
  content: Record<string, unknown>;
  answerKey?: readonly Record<string, unknown>[] | null;
  createdAt?: string;
}
