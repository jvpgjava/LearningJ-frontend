import { HttpClient, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import type {
  AttemptResponse,
  CreateQuestionRequest,
  CreateQuizRequest,
  CreateRubricRequest,
  GradeAttemptRequest,
  GradeResponse,
  QuestionResponse,
  QuizResponse,
  QuizSummaryResponse,
  RubricResponse,
  SubmitAttemptRequest,
  UpdateQuestionRequest,
} from './assessment.models';

/** Tentativa carregada com o relógio do servidor (header `Date`). */
export interface LoadedAttempt {
  attempt: AttemptResponse;
  /** Instante do servidor no momento da resposta, em ms; `null` sem header. */
  serverNowMs: number | null;
}

/**
 * Cliente tipado de avaliações (E06). Todas as rotas exigem sessão BFF,
 * exceto a verificação pública de certificado (outro serviço). O gabarito
 * só circula nas rotas do criador; as rotas do aluno nunca o devolvem —
 * a UI do aluno só exibe `correct`/`score` quando o backend os preenche
 * conforme a política de feedback (FULL + GRADED).
 */
@Injectable({ providedIn: 'root' })
export class AssessmentApiService {
  private readonly http = inject(HttpClient);

  // -- Criador: questões --

  createQuestion(courseId: string, request: CreateQuestionRequest): Observable<QuestionResponse> {
    return this.http.post<QuestionResponse>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/questions`,
      request,
    );
  }

  listQuestions(courseId: string): Observable<readonly QuestionResponse[]> {
    return this.http.get<readonly QuestionResponse[]>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/questions`,
    );
  }

  getQuestion(questionId: string): Observable<QuestionResponse> {
    return this.http.get<QuestionResponse>(
      `/api/v1/creator/questions/${encodeURIComponent(questionId)}`,
    );
  }

  updateQuestion(questionId: string, request: UpdateQuestionRequest): Observable<QuestionResponse> {
    return this.http.patch<QuestionResponse>(
      `/api/v1/creator/questions/${encodeURIComponent(questionId)}`,
      request,
    );
  }

  // -- Criador: quizzes --

  createQuiz(courseId: string, request: CreateQuizRequest): Observable<QuizResponse> {
    return this.http.post<QuizResponse>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/quizzes`,
      request,
    );
  }

  listQuizzes(courseId: string): Observable<readonly QuizResponse[]> {
    return this.http.get<readonly QuizResponse[]>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/quizzes`,
    );
  }

  getQuizForCreator(quizId: string): Observable<QuizResponse> {
    return this.http.get<QuizResponse>(`/api/v1/creator/quizzes/${encodeURIComponent(quizId)}`);
  }

  addQuizQuestion(
    quizId: string,
    request: { questionId: string; points?: number },
  ): Observable<QuizResponse> {
    return this.http.post<QuizResponse>(
      `/api/v1/creator/quizzes/${encodeURIComponent(quizId)}/questions`,
      request,
    );
  }

  publishQuiz(quizId: string): Observable<QuizResponse> {
    return this.http.post<QuizResponse>(
      `/api/v1/creator/quizzes/${encodeURIComponent(quizId)}/publish`,
      null,
    );
  }

  createRubric(quizId: string, request: CreateRubricRequest): Observable<RubricResponse> {
    return this.http.post<RubricResponse>(
      `/api/v1/creator/quizzes/${encodeURIComponent(quizId)}/rubrics`,
      request,
    );
  }

  listRubrics(quizId: string): Observable<readonly RubricResponse[]> {
    return this.http.get<readonly RubricResponse[]>(
      `/api/v1/creator/quizzes/${encodeURIComponent(quizId)}/rubrics`,
    );
  }

  // -- Criador: correção --

  listQuizAttempts(quizId: string): Observable<readonly AttemptResponse[]> {
    return this.http.get<readonly AttemptResponse[]>(
      `/api/v1/creator/quizzes/${encodeURIComponent(quizId)}/attempts`,
    );
  }

  getAttemptForCreator(attemptId: string): Observable<AttemptResponse> {
    return this.http.get<AttemptResponse>(
      `/api/v1/creator/attempts/${encodeURIComponent(attemptId)}`,
    );
  }

  gradeAttempt(attemptId: string, request: GradeAttemptRequest): Observable<AttemptResponse> {
    return this.http.post<AttemptResponse>(
      `/api/v1/creator/attempts/${encodeURIComponent(attemptId)}/grade`,
      request,
    );
  }

  getGrade(attemptId: string): Observable<GradeResponse> {
    return this.http.get<GradeResponse>(
      `/api/v1/creator/attempts/${encodeURIComponent(attemptId)}/grade`,
    );
  }

  // -- Aluno: quiz e tentativa --

  getQuizSummary(quizId: string): Observable<QuizSummaryResponse> {
    return this.http.get<QuizSummaryResponse>(`/api/v1/quizzes/${encodeURIComponent(quizId)}`);
  }

  startAttempt(quizId: string): Observable<AttemptResponse> {
    return this.http.post<AttemptResponse>(
      `/api/v1/quizzes/${encodeURIComponent(quizId)}/attempts`,
      null,
    );
  }

  getAttempt(attemptId: string): Observable<AttemptResponse> {
    return this.http.get<AttemptResponse>(`/api/v1/attempts/${encodeURIComponent(attemptId)}`);
  }

  /**
   * Carrega a tentativa lendo o header `Date` da resposta para sincronizar
   * o timer com o relógio do servidor: o prazo é `startedAt +
   * durationMinutes` do servidor, e o restante é calculado sobre o instante
   * do servidor, não só sobre o relógio do cliente.
   */
  loadAttempt(attemptId: string): Observable<LoadedAttempt> {
    return this.http
      .get<AttemptResponse>(`/api/v1/attempts/${encodeURIComponent(attemptId)}`, {
        observe: 'response',
      })
      .pipe(
        map((response: HttpResponse<AttemptResponse>) => {
          const dateHeader = response.headers.get('Date');
          const serverNowMs = dateHeader === null ? null : Date.parse(dateHeader);
          return {
            attempt: response.body as AttemptResponse,
            serverNowMs: Number.isNaN(serverNowMs) ? null : serverNowMs,
          };
        }),
      );
  }

  submitAttempt(attemptId: string, request: SubmitAttemptRequest): Observable<AttemptResponse> {
    return this.http.post<AttemptResponse>(
      `/api/v1/attempts/${encodeURIComponent(attemptId)}/submit`,
      request,
    );
  }
}
