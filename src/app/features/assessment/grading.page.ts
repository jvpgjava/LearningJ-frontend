import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { AssessmentApiService } from '../education/data-access/assessment-api.service';
import type {
  AttemptResponse,
  GradeResponse,
  ManualScoreRequest,
} from '../education/data-access/assessment.models';
import { ATTEMPT_STATUS_LABELS } from '../education/data-access/assessment.models';
import { formatDateTimePtBr } from '../../shared/format-date';

/**
 * Correção docente de uma tentativa (E06). Visão do criador: gabarito e
 * notas por questão sempre visíveis. A correção manual define a nota
 * final no servidor (fração 0–1 dos pontos por questão, com comentário
 * opcional por questão e geral). Tentativa em andamento não pode ser
 * corrigida (409 do backend).
 */
@Component({
  selector: 'app-grading-page',
  imports: [FormsModule, RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Correção da tentativa</h1>
    <p><a routerLink="/creator">← Voltar ao Creator Studio</a></p>

    @if (loading()) {
      <app-skeleton [lines]="6" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
      </p>
    } @else if (attempt()) {
      <p>
        Tentativa {{ attempt()?.attemptNumber }} — {{ statusLabel() }}
        @if (attempt()?.late) {
          <strong>· Enviada após o prazo</strong>
        }
        @if (attempt()?.score !== null) {
          · nota atual {{ attempt()?.score }}
        }
      </p>

      @if (grade()) {
        <p>
          Correção registrada em {{ formatDateTime(grade()?.gradedAt) }} — nota
          {{ grade()?.score }} ({{ grade()?.passed ? 'aprovado' : 'reprovado' }}).
          @if (grade()?.feedback) {
            Comentário: {{ grade()?.feedback }}
          }
        </p>
      }

      <form (ngSubmit)="saveGrade()" aria-label="Correção manual">
        @for (question of attempt()?.questions ?? []; track question.questionId) {
          <fieldset>
            <legend>
              Questão {{ question.position + 1 }} ({{ question.points }}
              {{ question.points === 1 ? 'ponto' : 'pontos' }})
            </legend>
            <p>{{ question.statement }}</p>
            <p>
              <strong>Resposta do aluno:</strong>
              {{ studentAnswer(question.questionId) }}
            </p>
            <p>
              Correção automática:
              @if (answerFor(question.questionId)?.correct === null) {
                sem correção automática (questão discursiva ou aguardando nota)
              } @else {
                {{ answerFor(question.questionId)?.correct ? 'correta' : 'incorreta' }}
                ({{ answerFor(question.questionId)?.score }} dos pontos)
              }
            </p>
            <p>
              <label [for]="'score-' + question.questionId">
                Nota manual (0–1 dos pontos da questão)
              </label>
              <input
                [id]="'score-' + question.questionId"
                [name]="'score-' + question.questionId"
                class="field-input"
                type="number"
                min="0"
                max="1"
                step="0.01"
                [ngModel]="manualScore(question.questionId)"
                (ngModelChange)="setManualScore(question.questionId, $event)"
              />
            </p>
            <p>
              <label [for]="'fb-' + question.questionId">Comentário (opcional)</label>
              <input
                [id]="'fb-' + question.questionId"
                [name]="'fb-' + question.questionId"
                class="field-input"
                type="text"
                maxlength="2000"
                [ngModel]="manualFeedback(question.questionId)"
                (ngModelChange)="setManualFeedback(question.questionId, $event)"
              />
            </p>
          </fieldset>
        }
        <p>
          <label for="grade-feedback">Comentário geral (opcional)</label>
          <textarea
            id="grade-feedback"
            name="gradeFeedback"
            class="field-textarea"
            maxlength="2000"
            [(ngModel)]="generalFeedback"
          ></textarea>
        </p>
        @if (gradeError()) {
          <p class="notice notice-error" role="alert">{{ gradeError() }}</p>
        }
        <p>
          <button type="submit" class="btn btn-primary" [disabled]="saving() || !canGrade()">
            Salvar correção
          </button>
        </p>
        @if (!canGrade()) {
          <p>A tentativa ainda está em andamento; a correção só abre após o envio.</p>
        }
      </form>
    }
  `,
  styles: `
    fieldset {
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
export class GradingPageComponent implements OnInit {
  protected readonly formatDateTime = formatDateTimePtBr;
  private readonly api = inject(AssessmentApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  readonly attempt = signal<AttemptResponse | null>(null);
  readonly grade = signal<GradeResponse | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly saving = signal(false);
  readonly gradeError = signal<string | null>(null);

  generalFeedback = '';

  private readonly scores = signal<Record<string, { score: number | null; feedback: string }>>({});
  private attemptId = '';

  ngOnInit(): void {
    this.attemptId = this.route.snapshot.paramMap.get('attemptId') ?? '';
    void this.load();
  }

  statusLabel(): string {
    const attempt = this.attempt();
    return attempt === null ? '' : ATTEMPT_STATUS_LABELS[attempt.status];
  }

  canGrade(): boolean {
    return this.attempt()?.status !== 'IN_PROGRESS';
  }

  answerFor(questionId: string): AttemptResponse['answers'][number] | undefined {
    return this.attempt()?.answers.find((answer) => answer.questionId === questionId);
  }

  studentAnswer(questionId: string): string {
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

  manualScore(questionId: string): number | null {
    return this.scores()[questionId]?.score ?? this.answerFor(questionId)?.score ?? null;
  }

  setManualScore(questionId: string, value: number | null): void {
    this.scores.update((scores) => ({
      ...scores,
      [questionId]: { score: value, feedback: scores[questionId]?.feedback ?? '' },
    }));
  }

  manualFeedback(questionId: string): string {
    return this.scores()[questionId]?.feedback ?? this.answerFor(questionId)?.feedback ?? '';
  }

  setManualFeedback(questionId: string, value: string): void {
    this.scores.update((scores) => ({
      ...scores,
      [questionId]: {
        score: scores[questionId]?.score ?? null,
        feedback: value,
      },
    }));
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.attempt.set(await firstValueFrom(this.api.getAttemptForCreator(this.attemptId)));
      try {
        this.grade.set(await firstValueFrom(this.api.getGrade(this.attemptId)));
      } catch {
        this.grade.set(null);
      }
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async saveGrade(): Promise<void> {
    this.gradeError.set(null);
    const scores: ManualScoreRequest[] = [];
    for (const question of this.attempt()?.questions ?? []) {
      const entry = this.scores()[question.questionId];
      if (entry === undefined || entry.score === null) {
        continue;
      }
      if (entry.score < 0 || entry.score > 1) {
        this.gradeError.set('Cada nota manual fica entre 0 e 1.');
        return;
      }
      scores.push({
        questionId: question.questionId,
        score: entry.score,
        feedback: entry.feedback === '' ? undefined : entry.feedback,
      });
    }
    if (scores.length === 0) {
      this.gradeError.set('Informe ao menos uma nota manual por questão.');
      return;
    }
    this.saving.set(true);
    try {
      const graded = await firstValueFrom(
        this.api.gradeAttempt(this.attemptId, {
          scores,
          feedback: this.generalFeedback === '' ? undefined : this.generalFeedback,
        }),
      );
      this.attempt.set(graded);
      this.grade.set(await firstValueFrom(this.api.getGrade(this.attemptId)));
      this.toast.success('Correção salva.');
    } catch (error) {
      this.gradeError.set(problemMessage(error));
    } finally {
      this.saving.set(false);
    }
  }
}
