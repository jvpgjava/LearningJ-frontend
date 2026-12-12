import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { AssessmentApiService } from '../education/data-access/assessment-api.service';
import type { AttemptResponse } from '../education/data-access/assessment.models';
import { ATTEMPT_STATUS_LABELS } from '../education/data-access/assessment.models';

/** Tentativas de um quiz, visão do criador (E06): com notas e gabarito. */
@Component({
  selector: 'app-quiz-attempts-page',
  imports: [RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Tentativas do quiz</h1>
    <p><a routerLink="/creator">← Voltar ao Creator Studio</a></p>

    @if (loading()) {
      <app-skeleton [lines]="4" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
      </p>
    } @else if (attempts().length === 0) {
      <p>Nenhuma tentativa neste quiz.</p>
    } @else {
      <ul>
        @for (attempt of attempts(); track attempt.id) {
          <li>
            Tentativa {{ attempt.attemptNumber }} — {{ statusLabel(attempt.status) }}
            @if (attempt.score !== null) {
              · nota {{ attempt.score }}
              @if (attempt.passed !== null) {
                ({{ attempt.passed ? 'aprovado' : 'reprovado' }})
              }
            }
            @if (attempt.late) {
              · <strong>atrasada</strong>
            }
            <a [routerLink]="['/creator/tentativas', attempt.id]">Corrigir / ver detalhe</a>
          </li>
        }
      </ul>
    }
  `,
  styles: `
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
export class QuizAttemptsPageComponent implements OnInit {
  private readonly api = inject(AssessmentApiService);
  private readonly route = inject(ActivatedRoute);

  readonly attempts = signal<readonly AttemptResponse[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  private quizId = '';

  ngOnInit(): void {
    this.quizId = this.route.snapshot.paramMap.get('quizId') ?? '';
    void this.load();
  }

  statusLabel(status: AttemptResponse['status']): string {
    return ATTEMPT_STATUS_LABELS[status];
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.attempts.set(await firstValueFrom(this.api.listQuizAttempts(this.quizId)));
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
}
