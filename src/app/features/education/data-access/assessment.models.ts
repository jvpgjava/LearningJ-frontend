/**
 * Modelos de avaliação, trilhas e certificados (F03), espelhados nos DTOs
 * reais do education-service (openapi.yaml e
 * adapters/in/web/v1/dto/response/*Responses.java). Nenhum campo foi
 * assumido: nomes e tipos conferem com os records Java.
 *
 * Segurança: o gabarito (`correct`) só existe nas respostas do criador.
 * Na visão do aluno, as opções da tentativa sempre chegam com
 * `correct: null` e as respostas só trazem `correct`/`score`/`feedback`
 * quando a política de feedback é FULL e a tentativa está GRADED; a nota
 * total só aparece quando a política não é NONE e a tentativa está GRADED.
 * A UI do aluno nunca calcula acerto no cliente: só exibe o que o backend
 * devolveu (campos não nulos).
 */

export type QuestionType = 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'ESSAY';

export type FeedbackPolicy = 'NONE' | 'SCORE_ONLY' | 'FULL';

export type QuizStatus = 'DRAFT' | 'PUBLISHED';

export type AttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'GRADED';

export type PathStatus = 'DRAFT' | 'PUBLISHED';

export type ProjectStatus = 'SUBMITTED' | 'REVIEWED';

export type CertificateStatus = 'ACTIVE' | 'REVOKED';

export type VerificationStatus = 'ACTIVE' | 'REVOKED' | 'NOT_FOUND';

export interface AnswerOptionRequest {
  text: string;
  correct?: boolean;
  position?: number;
}

export interface CreateQuestionRequest {
  title: string;
  statement: string;
  type: QuestionType;
  options?: AnswerOptionRequest[];
}

export interface UpdateQuestionRequest {
  title?: string;
  statement?: string;
  options?: AnswerOptionRequest[];
}

export interface AnswerOptionResponse {
  id: string;
  text: string;
  /** Gabarito. Só o criador recebe `true`/`false`; o aluno recebe `null`. */
  correct: boolean | null;
  position: number;
}

export interface QuestionResponse {
  id: string;
  courseId: string;
  title: string;
  type: QuestionType;
  currentVersion: number;
  statement: string;
  options: readonly AnswerOptionResponse[];
}

export interface CreateQuizRequest {
  title: string;
  description?: string;
  passingScore?: number;
  durationMinutes?: number;
  maxAttempts?: number;
  feedbackPolicy?: FeedbackPolicy;
}

export interface QuizQuestionResponse {
  questionId: string;
  questionVersionId: string;
  position: number;
  points: number;
  title: string;
  type: QuestionType;
  statement: string;
  options: readonly AnswerOptionResponse[];
}

export interface QuizResponse {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  passingScore: number;
  durationMinutes: number | null;
  maxAttempts: number | null;
  feedbackPolicy: FeedbackPolicy;
  status: QuizStatus;
  questions: readonly QuizQuestionResponse[];
}

export interface QuizSummaryResponse {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  passingScore: number;
  durationMinutes: number | null;
  maxAttempts: number | null;
  feedbackPolicy: FeedbackPolicy;
  status: QuizStatus;
  questionCount: number;
}

export interface AttemptQuestionResponse {
  questionId: string;
  position: number;
  points: number;
  statement: string;
  type: QuestionType;
  /** Opções sem gabarito: `correct` é sempre `null` na visão do aluno. */
  options: readonly AnswerOptionResponse[];
}

export interface AttemptAnswerResponse {
  questionId: string;
  selectedOptionIds: readonly string[];
  answerText: string | null;
  /** Só com FULL após correção; `null` nos demais casos. */
  correct: boolean | null;
  /** Fração 0–1 dos pontos da questão; só com FULL após correção. */
  score: number | null;
  feedback: string | null;
}

export interface AttemptResponse {
  id: string;
  quizId: string;
  attemptNumber: number;
  status: AttemptStatus;
  startedAt: string;
  submittedAt: string | null;
  /** Nota total 0–100; `null` com correção manual pendente ou política NONE. */
  score: number | null;
  passed: boolean | null;
  /** Envio após o prazo; a tentativa é aceita e sinalizada (servidor). */
  late: boolean;
  manualPending: boolean;
  questions: readonly AttemptQuestionResponse[];
  answers: readonly AttemptAnswerResponse[];
}

export interface SubmitAnswerRequest {
  questionId: string;
  selectedOptionIds?: string[];
  answerText?: string;
}

export interface SubmitAttemptRequest {
  answers: SubmitAnswerRequest[];
}

export interface ManualScoreRequest {
  questionId: string;
  /** Fração 0–1 dos pontos da questão. */
  score: number;
  feedback?: string;
}

export interface GradeAttemptRequest {
  scores?: ManualScoreRequest[];
  rubricScores?: Record<string, number>;
  feedback?: string;
}

export interface CreateRubricRequest {
  title: string;
  criteria?: { title: string; maxScore: number; description?: string }[];
}

export interface RubricCriterionResponse {
  id: string;
  title: string;
  maxScore: number;
  description: string | null;
}

export interface RubricResponse {
  id: string;
  quizId: string;
  title: string;
  criteria: readonly RubricCriterionResponse[];
}

export interface GradeResponse {
  attemptId: string;
  graderId: string;
  score: number;
  passed: boolean;
  feedback: string | null;
  rubricScores: Record<string, number>;
  gradedAt: string;
}

export interface CreatePathRequest {
  title: string;
  description?: string;
}

export interface PathResponse {
  id: string;
  title: string;
  description: string | null;
  ownerId: string;
  status: PathStatus;
  createdAt: string;
}

export interface PathCourseResponse {
  courseId: string;
  position: number;
  prerequisiteCourseId: string | null;
}

export interface PathProgressCourse {
  courseId: string;
  courseTitle: string;
  enrolled: boolean;
  completed: boolean;
  progressPercent: number;
}

export interface PathProgressResponse {
  pathId: string;
  title: string;
  overallPercent: number;
  courses: readonly PathProgressCourse[];
}

export interface SubmitProjectRequest {
  title: string;
  description?: string;
  portfolioUrl: string;
}

export interface ProjectSubmissionResponse {
  id: string;
  pathId: string;
  userId: string;
  title: string;
  description: string | null;
  portfolioUrl: string;
  status: ProjectStatus;
  feedback: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export interface CertificateResponse {
  id: string;
  userId: string;
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  /** Código aleatório de 12 caracteres para verificação pública. */
  code: string;
  status: CertificateStatus;
  /** Opt-in de compartilhamento; sem ele a verificação omite o curso. */
  shared: boolean;
  issuedAt: string;
  revokedAt: string | null;
}

export interface VerificationResponse {
  code: string;
  valid: boolean;
  status: VerificationStatus;
  /** Só quando o certificado tem compartilhamento opt-in. */
  courseTitle: string | null;
  issuedAt: string | null;
  shared: boolean;
}

export interface ValidatedMaterial {
  id: string;
  courseId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  status: string;
  license: string | null;
  indexEligible: boolean;
}

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  SINGLE_CHOICE: 'Múltipla escolha',
  MULTIPLE_CHOICE: 'Múltiplas respostas',
  TRUE_FALSE: 'Verdadeiro ou falso',
  ESSAY: 'Discursiva',
};

export const FEEDBACK_POLICY_LABELS: Record<FeedbackPolicy, string> = {
  NONE: 'Sem feedback',
  SCORE_ONLY: 'Somente a nota',
  FULL: 'Completo (nota, acertos e comentários)',
};

export const ATTEMPT_STATUS_LABELS: Record<AttemptStatus, string> = {
  IN_PROGRESS: 'Em andamento',
  SUBMITTED: 'Enviada — aguardando correção',
  GRADED: 'Corrigida',
};

export const PATH_STATUS_LABELS: Record<PathStatus, string> = {
  DRAFT: 'Rascunho',
  PUBLISHED: 'Publicada',
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  SUBMITTED: 'Enviada',
  REVIEWED: 'Revisada',
};

export const CERTIFICATE_STATUS_LABELS: Record<CertificateStatus, string> = {
  ACTIVE: 'Ativo',
  REVOKED: 'Revogado',
};

/**
 * Prazo da tentativa, calculado a partir do `startedAt` do servidor e da
 * duração do quiz. O prazo é do servidor (o backend marca `late`); o
 * cliente só o exibe. Sem duração configurada não há prazo.
 */
export function attemptDeadlineMs(
  startedAt: string,
  durationMinutes: number | null,
): number | null {
  if (durationMinutes === null || durationMinutes === undefined) {
    return null;
  }
  return Date.parse(startedAt) + durationMinutes * 60_000;
}

/** Milissegundos restantes até o prazo; `null` sem prazo; nunca negativo. */
export function remainingMs(deadlineMs: number | null, nowMs: number): number | null {
  if (deadlineMs === null) {
    return null;
  }
  return Math.max(0, deadlineMs - nowMs);
}

/** Formata o restante como `MM:SS` ou `H:MM:SS`. */
export function formatRemainingMs(ms: number): string {
  const totalSeconds = Math.ceil(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}
