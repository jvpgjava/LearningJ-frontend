import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { AssessmentApiService } from '../education/data-access/assessment-api.service';
import type { QuizSummaryResponse } from '../education/data-access/assessment.models';
import { FEEDBACK_POLICY_LABELS } from '../education/data-access/assessment.models';

/**
 * Resumo do quiz para o aluno (E06): sem questões e sem gabarito — o
 * backend só devolve o resumo. Iniciar cria a tentativa no servidor
 * (201); o limite de tentativas é do servidor (409 quando esgotado).
 */
@Component({
  selector: 'app-quiz-page',
  imports: [RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Avaliação</h1>
    <p><a routerLink="/app/meus-cursos">← Voltar para meus cursos</a></p>

    @if (loading()) {
      <app-skeleton [lines]="4" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
      </p>
    } @else if (quiz()) {
      <h2>{{ quiz()?.title }}</h2>
      @if (quiz()?.description) {
        <p>{{ quiz()?.description }}</p>
      }
      <dl>
        <div>
          <dt>Questões</dt>
          <dd>{{ quiz()?.questionCount }}</dd>
        </div>
        <div>
          <dt>Nota mínima para aprovação</dt>
          <dd>{{ quiz()?.passingScore }}</dd>
        </div>
        <div>
          <dt>Duração por tentativa</dt>
          <dd>
            @if (quiz()?.durationMinutes === null) {
              Sem limite de tempo
            } @else {
              {{ quiz()?.durationMinutes }} minutos
            }
          </dd>
        </div>
        <div>
          <dt>Máximo de tentativas</dt>
          <dd>
            @if (quiz()?.maxAttempts === null) {
              Ilimitado
            } @else {
              {{ quiz()?.maxAttempts }}
            }
          </dd>
        </div>
        <div>
          <dt>Feedback após a correção</dt>
          <dd>{{ feedbackLabel() }}</dd>
        </div>
      </dl>
      <p>
        O prazo é controlado pelo servidor a partir do início da tentativa. Enviar depois do prazo é
        aceito, mas fica marcado como atrasado.
      </p>
      @if (startError()) {
        <p class="notice notice-error" role="alert">{{ startError() }}</p>
      }
      <p>
        <button
          type="button"
          class="btn btn-primary"
          [disabled]="starting()"
          (click)="startAttempt()"
        >
          Iniciar tentativa
        </button>
      </p>
    }
  `,
  styles: `
    dl div {
      display: flex;
      gap: 0.5rem;
      margin: 0.25rem 0;
    }

    dl dt {
      font-weight: 600;
    }

    dl dd {
      margin: 0;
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
export class QuizPageComponent implements OnInit {
  private readonly api = inject(AssessmentApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly quiz = signal<QuizSummaryResponse | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly starting = signal(false);
  readonly startError = signal<string | null>(null);

  private quizId = '';

  ngOnInit(): void {
    this.quizId = this.route.snapshot.paramMap.get('quizId') ?? '';
    void this.load();
  }

  feedbackLabel(): string {
    const quiz = this.quiz();
    return quiz === null ? '' : FEEDBACK_POLICY_LABELS[quiz.feedbackPolicy];
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.quiz.set(await firstValueFrom(this.api.getQuizSummary(this.quizId)));
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async startAttempt(): Promise<void> {
    this.starting.set(true);
    this.startError.set(null);
    try {
      const attempt = await firstValueFrom(this.api.startAttempt(this.quizId));
      await this.router.navigate(['/app/tentativas', attempt.id]);
    } catch (error) {
      this.startError.set(problemMessage(error));
      this.toast.error(problemMessage(error));
    } finally {
      this.starting.set(false);
    }
  }
}
