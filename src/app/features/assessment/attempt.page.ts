import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { AssessmentApiService } from '../education/data-access/assessment-api.service';
import type {
  AttemptResponse,
  QuizSummaryResponse,
  SubmitAttemptRequest,
} from '../education/data-access/assessment.models';
import {
  attemptDeadlineMs,
  ATTEMPT_STATUS_LABELS,
  formatRemainingMs,
  QUESTION_TYPE_LABELS,
  remainingMs,
} from '../education/data-access/assessment.models';

/**
 * Tentativa do aluno (E06).
 *
 * Timer sincronizado com o servidor: o prazo é `startedAt +
 * durationMinutes`, com `startedAt` vindo do backend; o instante "agora"
 * usa o header `Date` da resposta (deslocamento servidor–cliente) e só
 * recai no relógio local se o header faltar. Quando o prazo acaba, a
 * tentativa é enviada automaticamente uma única vez — a decisão de
 * atraso (`late`) e da nota é do servidor.
 *
 * Feedback conforme a política: a UI só exibe acerto, nota por questão e
 * comentário quando o backend os devolveu (FULL + GRADED); a nota total
 * só aparece quando o backend a devolveu (política diferente de NONE +
 * GRADED). Enquanto houver correção manual pendente, a tentativa fica
 * como "aguardando correção" e nenhuma nota é mostrada.
 */
@Component({
  selector: 'app-attempt-page',
  imports: [FormsModule, RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Tentativa</h1>
    <p><a routerLink="/app/meus-cursos">← Voltar para meus cursos</a></p>

    @if (loading()) {
      <app-skeleton [lines]="6" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
      </p>
    } @else if (attempt()) {
      <h2>{{ quiz()?.title }}</h2>
      <p>
        Tentativa {{ attempt()?.attemptNumber }} — {{ statusLabel() }}
        @if (attempt()?.late) {
          <strong>· Enviada após o prazo</strong>
        }
      </p>

      @if (isInProgress()) {
        @if (remainingLabel() !== null) {
          <p role="timer" [attr.aria-label]="'Tempo restante: ' + remainingLabel()">
            Tempo restante: <strong>{{ remainingLabel() }}</strong>
          </p>
        } @else {
          <p>Sem limite de tempo.</p>
        }

        <form (ngSubmit)="submit(false)" aria-label="Tentativa">
          @for (question of attempt()?.questions ?? []; track question.questionId) {
            <fieldset>
              <legend>
                Questão {{ question.position + 1 }} ({{ question.points }}
                {{ question.points === 1 ? 'ponto' : 'pontos' }}) —
                {{ questionTypeLabel(question.type) }}
              </legend>
              <p>{{ question.statement }}</p>
              @if (question.type === 'ESSAY') {
                <p>
                  <label [for]="'essay-' + question.questionId">Sua resposta</label>
                  <textarea
                    [id]="'essay-' + question.questionId"
                    [name]="'essay-' + question.questionId"
                    class="field-textarea"
                    maxlength="10000"
                    [ngModel]="essayAnswer(question.questionId)"
                    (ngModelChange)="setEssayAnswer(question.questionId, $event)"
                  ></textarea>
                </p>
              } @else if (question.type === 'MULTIPLE_CHOICE') {
                @for (option of question.options; track option.id) {
                  <p>
                    <label>
                      <input
                        type="checkbox"
                        [name]="'opt-' + question.questionId + '-' + option.id"
                        [checked]="isSelected(question.questionId, option.id)"
                        (change)="toggleOption(question.questionId, option.id)"
                      />
                      {{ option.text }}
                    </label>
                  </p>
                }
              } @else {
                @for (option of question.options; track option.id) {
                  <p>
                    <label>
                      <input
                        type="radio"
                        [name]="'q-' + question.questionId"
                        [value]="option.id"
                        [checked]="isSelected(question.questionId, option.id)"
                        (change)="selectSingle(question.questionId, option.id)"
                      />
                      {{ option.text }}
                    </label>
                  </p>
                }
              }
            </fieldset>
          }
          @if (submitError()) {
            <p class="notice notice-error" role="alert">{{ submitError() }}</p>
          }
          <p>
            <button type="submit" class="btn btn-primary" [disabled]="submitting()">
              Enviar tentativa
            </button>
          </p>
        </form>
      } @else {
        @if (attempt()?.status === 'SUBMITTED') {
          <p class="notice" role="status">
            Tentativa enviada e aguardando correção manual. A nota aparece aqui quando a correção
            terminar.
          </p>
        }
        @if (attempt()?.score !== null) {
          <p>
            Nota: <strong>{{ attempt()?.score }}</strong>
            @if (attempt()?.passed !== null) {
              — {{ attempt()?.passed ? 'Aprovado' : 'Reprovado' }} (mínimo
              {{ quiz()?.passingScore }})
            }
          </p>
        } @else if (attempt()?.status === 'GRADED') {
          <p>Este quiz não mostra nota (política de feedback sem nota).</p>
        }

        @for (question of attempt()?.questions ?? []; track question.questionId) {
          <section [attr.aria-label]="'Questão ' + (question.position + 1)">
            <h3>Questão {{ question.position + 1 }}</h3>
            <p>{{ question.statement }}</p>
            <p><strong>Sua resposta:</strong> {{ answerSummary(question.questionId) }}</p>
            @if (showDetail(question.questionId)) {
              <p>
                {{ answerFor(question.questionId)?.correct ? 'Correta' : 'Incorreta' }}
                @if (answerFor(question.questionId)?.score !== null) {
                  — {{ answerFor(question.questionId)?.score }} dos pontos
                }
              </p>
            }
            @if (answerFor(question.questionId)?.feedback) {
              <p>
                <strong>Comentário do corretor:</strong>
                {{ answerFor(question.questionId)?.feedback }}
              </p>
            }
          </section>
        }
      }
    }
  `,
  styles: `
    fieldset,
    section {
      margin-top: 1.5rem;
      padding: 1rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
    }

    .notice {
      padding: 0.75rem 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--color-border);
    }

    .notice-error {
      background: var(--color-danger-bg);
      color: var(--color-danger);
    }
  `,
})
export class AttemptPageComponent implements OnInit, OnDestroy {
  private readonly api = inject(AssessmentApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  readonly attempt = signal<AttemptResponse | null>(null);
  readonly quiz = signal<QuizSummaryResponse | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly submitting = signal(false);
  readonly submitError = signal<string | null>(null);
  readonly remainingLabel = signal<string | null>(null);

  /** Respostas locais: nunca contêm gabarito. */
  private readonly answers = signal<
    Record<string, { selectedOptionIds: string[]; answerText: string }>
  >({});
  private deadlineMs: number | null = null;
  private clockOffsetMs = 0;
  private timerId: number | null = null;
  private autoSubmitted = false;
  private attemptId = '';

  ngOnInit(): void {
    this.attemptId = this.route.snapshot.paramMap.get('attemptId') ?? '';
    void this.load();
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  isInProgress(): boolean {
    return this.attempt()?.status === 'IN_PROGRESS';
  }

  statusLabel(): string {
    const attempt = this.attempt();
    return attempt === null ? '' : ATTEMPT_STATUS_LABELS[attempt.status];
  }

  questionTypeLabel(type: AttemptResponse['questions'][number]['type']): string {
    return QUESTION_TYPE_LABELS[type];
  }

  answerFor(questionId: string): AttemptResponse['answers'][number] | undefined {
    return this.attempt()?.answers.find((answer) => answer.questionId === questionId);
  }

  /**
   * O backend só preenche `correct` quando a política é FULL e a tentativa
   * está GRADED; `undefined` (sem resposta) e `null` (política não permite)
   * nunca mostram acerto no cliente.
   */
  showDetail(questionId: string): boolean {
    const correct = this.answerFor(questionId)?.correct;
    return correct !== null && correct !== undefined;
  }

  essayAnswer(questionId: string): string {
    return this.answers()[questionId]?.answerText ?? '';
  }

  setEssayAnswer(questionId: string, text: string): void {
    this.answers.update((answers) => ({
      ...answers,
      [questionId]: {
        selectedOptionIds: answers[questionId]?.selectedOptionIds ?? [],
        answerText: text,
      },
    }));
  }

  isSelected(questionId: string, optionId: string): boolean {
    return this.answers()[questionId]?.selectedOptionIds.includes(optionId) ?? false;
  }

  selectSingle(questionId: string, optionId: string): void {
    this.answers.update((answers) => ({
      ...answers,
      [questionId]: { selectedOptionIds: [optionId], answerText: '' },
    }));
  }

  toggleOption(questionId: string, optionId: string): void {
    this.answers.update((answers) => {
      const current = answers[questionId]?.selectedOptionIds ?? [];
      const next = current.includes(optionId)
        ? current.filter((id) => id !== optionId)
        : [...current, optionId];
      return { ...answers, [questionId]: { selectedOptionIds: next, answerText: '' } };
    });
  }

  answerSummary(questionId: string): string {
    const answer = this.answerFor(questionId);
    if (answer === undefined) {
      return 'Sem resposta.';
    }
    if (answer.answerText !== null && answer.answerText !== '') {
      return answer.answerText;
    }
    const question = this.attempt()?.questions.find((q) => q.questionId === questionId);
    const selected = (answer.selectedOptionIds ?? [])
      .map((id) => question?.options.find((option) => option.id === id)?.text)
      .filter((text): text is string => text !== undefined);
    return selected.length > 0 ? selected.join('; ') : 'Sem resposta.';
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const { attempt, serverNowMs } = await firstValueFrom(this.api.loadAttempt(this.attemptId));
      if (serverNowMs !== null) {
        this.clockOffsetMs = serverNowMs - Date.now();
      }
      this.attempt.set(attempt);
      const summary = await firstValueFrom(this.api.getQuizSummary(attempt.quizId));
      this.quiz.set(summary);
      this.deadlineMs = attemptDeadlineMs(attempt.startedAt, summary.durationMinutes);
      this.seedAnswersFromServer(attempt);
      this.startTimer();
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  private seedAnswersFromServer(attempt: AttemptResponse): void {
    const seeded: Record<string, { selectedOptionIds: string[]; answerText: string }> = {};
    for (const answer of attempt.answers) {
      seeded[answer.questionId] = {
        selectedOptionIds: [...answer.selectedOptionIds],
        answerText: answer.answerText ?? '',
      };
    }
    this.answers.set(seeded);
  }

  private startTimer(): void {
    this.stopTimer();
    if (this.deadlineMs === null || !this.isInProgress()) {
      this.remainingLabel.set(null);
      return;
    }
    const tick = (): void => {
      const remaining = remainingMs(this.deadlineMs, Date.now() + this.clockOffsetMs);
      if (remaining === null) {
        this.remainingLabel.set(null);
        return;
      }
      this.remainingLabel.set(formatRemainingMs(remaining));
      if (remaining <= 0 && !this.autoSubmitted && this.isInProgress()) {
        this.autoSubmitted = true;
        this.toast.error('O prazo acabou. A tentativa foi enviada automaticamente.');
        void this.submit(true);
      }
    };
    tick();
    this.timerId = window.setInterval(tick, 1000);
  }

  private stopTimer(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  async submit(auto: boolean): Promise<void> {
    if (this.submitting() || !this.isInProgress()) {
      return;
    }
    this.submitting.set(true);
    this.submitError.set(null);
    const request: SubmitAttemptRequest = {
      answers: (this.attempt()?.questions ?? []).map((question) => {
        const local = this.answers()[question.questionId];
        return question.type === 'ESSAY'
          ? { questionId: question.questionId, answerText: local?.answerText ?? '' }
          : {
              questionId: question.questionId,
              selectedOptionIds: local?.selectedOptionIds ?? [],
            };
      }),
    };
    try {
      const submitted = await firstValueFrom(this.api.submitAttempt(this.attemptId, request));
      this.stopTimer();
      this.attempt.set(submitted);
      if (auto) {
        this.toast.success('Tentativa enviada após o prazo. O servidor marcou o atraso.');
      } else {
        this.toast.success('Tentativa enviada.');
      }
    } catch (error) {
      this.submitError.set(problemMessage(error));
    } finally {
      this.submitting.set(false);
    }
  }
}
