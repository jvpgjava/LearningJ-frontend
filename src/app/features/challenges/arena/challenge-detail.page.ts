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
import { IdentityApiService } from '../../../core/auth/identity-api.service';
import { AI_GENERATE_PERMISSION } from '../../../core/auth/models';
import { newIdempotencyKey } from '../../../core/http/idempotency';
import { friendlyProblemMessage } from '../../../core/http/problem-details';
import { ToastService } from '../../../core/toast/toast.service';
import { SkeletonComponent } from '../../../shared/ui/skeleton/skeleton.component';
import { GenerationApiService } from '../../ai/data-access/generation-api.service';
import type {
  ArenaHintContent,
  ArenaResponse,
  ArenaReviewContent,
} from '../../ai/data-access/generation.models';
import { ChallengeApiService } from '../data-access/challenge-api.service';
import type { ChallengeHint, PublicChallenge, Submission } from '../data-access/challenge.models';
import {
  CHALLENGE_DIFFICULTY_LABELS,
  SUBMISSION_STATUS_LABELS,
  SUBMISSION_VERDICT_LABELS,
} from '../data-access/challenge.models';
import { CodeEditorComponent } from './code-editor.component';
import { formatDateTimePtBr } from '../../../shared/format-date';

const MAX_POLLS = 20;
const POLL_INTERVAL_MS = 3000;

/**
 * Detalhe do desafio na Code Arena (W07). Enunciado, exemplos e testes
 * públicos vêm do DTO do aluno — casos ocultos e solução nunca chegam ao
 * navegador. Com executionEnabled=false o botão de submeter fica
 * desabilitado com explicação; nenhum código roda no cliente. Dicas do
 * desafio são progressivas por nível; dica/revisão de IA são texto do
 * modelo (fallback rotulado), sem veredito.
 */
@Component({
  selector: 'app-challenge-detail-page',
  imports: [FormsModule, RouterLink, SkeletonComponent, CodeEditorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p><a routerLink="/app/desafios">← Code Arena</a></p>

    @if (loading()) {
      <app-skeleton [lines]="6" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
      </p>
    } @else if (challenge(); as challenge) {
      <h1>{{ challenge.title }}</h1>
      <p>
        {{ difficultyLabel(challenge) }} · versão {{ challenge.version }}
        @if (challenge.tags && challenge.tags.length > 0) {
          · {{ challenge.tags.join(', ') }}
        }
      </p>

      @if (!challenge.executionEnabled) {
        <p class="notice notice-warning" role="note">
          Execução desativada: o runner isolado ainda não foi validado (gate R04). Você pode ler o
          enunciado, usar as dicas e preparar seu código, mas submissões estão desabilitadas e
          nenhum código é executado.
        </p>
      }

      <section aria-labelledby="enunciado">
        <h2 id="enunciado">Enunciado</h2>
        <p class="statement">{{ challenge.statement }}</p>
        @if (challenge.objectives && challenge.objectives.length > 0) {
          <h3>Objetivos</h3>
          <ul>
            @for (objective of challenge.objectives; track objective) {
              <li>{{ objective }}</li>
            }
          </ul>
        }
        @if (challenge.constraints && challenge.constraints.length > 0) {
          <h3>Restrições</h3>
          <ul>
            @for (constraint of challenge.constraints; track constraint) {
              <li>{{ constraint }}</li>
            }
          </ul>
        }
        @if (challenge.inputContract) {
          <p><strong>Entrada:</strong> {{ challenge.inputContract }}</p>
        }
        @if (challenge.outputContract) {
          <p><strong>Saída:</strong> {{ challenge.outputContract }}</p>
        }
        @if (challenge.expectedComplexity) {
          <p><strong>Complexidade esperada:</strong> {{ challenge.expectedComplexity }}</p>
        }
        <p>
          Limites: {{ challenge.timeLimitMs ?? '—' }} ms · {{ challenge.memoryLimitMb ?? '—' }} MB ·
          código até {{ challenge.maxCodeBytes ?? '—' }} bytes
        </p>
      </section>

      @if (challenge.examples && challenge.examples.length > 0) {
        <section aria-labelledby="exemplos">
          <h2 id="exemplos">Exemplos</h2>
          @for (example of challenge.examples; track $index) {
            <h3>Exemplo {{ $index + 1 }}</h3>
            <p>Entrada:</p>
            <pre class="code-block" tabindex="0">{{ example.input }}</pre>
            <p>Saída:</p>
            <pre class="code-block" tabindex="0">{{ example.output }}</pre>
            @if (example.explanation) {
              <p>{{ example.explanation }}</p>
            }
          }
        </section>
      }

      @if (challenge.publicTests && challenge.publicTests.length > 0) {
        <section aria-labelledby="testes-publicos">
          <h2 id="testes-publicos">Testes públicos</h2>
          <ul>
            @for (test of challenge.publicTests; track test.name) {
              <li>
                <strong>{{ test.name }}</strong>: entrada <code>{{ test.input }}</code> → saída
                esperada <code>{{ test.expectedOutput }}</code>
              </li>
            }
          </ul>
          <p>Também existem testes ocultos avaliados no servidor; eles não são exibidos aqui.</p>
        </section>
      }

      <section aria-labelledby="solucao">
        <h2 id="solucao">Sua solução</h2>
        <p>
          <label for="language">Linguagem</label>
          <select id="language" class="field-select" name="language" [(ngModel)]="language">
            <option value="JAVA">Java</option>
          </select>
        </p>
        <app-code-editor
          [(code)]="code"
          label="Código da solução (Java)"
          editorId="codigo-solucao"
          [maxCodeBytes]="challenge.maxCodeBytes ?? null"
        />
        @if (submitError()) {
          <p class="notice notice-error" role="alert">{{ submitError() }}</p>
        }
        <p>
          <button
            type="button"
            class="btn btn-primary"
            [disabled]="!challenge.executionEnabled || submitting() || !code().trim()"
            [attr.aria-describedby]="!challenge.executionEnabled ? 'execucao-desativada' : null"
            (click)="submit(challenge)"
          >
            {{ submitting() ? 'Enviando…' : 'Submeter solução' }}
          </button>
        </p>
        @if (!challenge.executionEnabled) {
          <p id="execucao-desativada">
            Submissão desabilitada enquanto a execução estiver desativada no servidor.
          </p>
        }
      </section>

      <section aria-labelledby="dicas">
        <h2 id="dicas">Dicas</h2>
        @if ((challenge.hintsCount ?? 0) > 0) {
          <p>
            Este desafio tem {{ challenge.hintsCount }}
            {{ challenge.hintsCount === 1 ? 'dica progressiva' : 'dicas progressivas' }}.
          </p>
          <ul>
            @for (hint of revealedHints(); track hint.level) {
              <li>
                <strong>Nível {{ hint.level }}:</strong> {{ hint.hint }}
              </li>
            }
          </ul>
          @if (revealedHints().length < (challenge.hintsCount ?? 0)) {
            <button
              type="button"
              class="btn btn-secondary"
              [disabled]="loadingHint()"
              (click)="revealNextHint(challenge)"
            >
              Revelar próxima dica
            </button>
          }
        } @else {
          <p>Este desafio não tem dicas cadastradas.</p>
        }
        @if (hintError()) {
          <p class="notice notice-error" role="alert">{{ hintError() }}</p>
        }

        <h3>Dica da IA</h3>
        <p>
          <label for="ai-hint-level">Nível da dica da IA</label>
          <select
            id="ai-hint-level"
            class="field-select"
            name="aiHintLevel"
            [(ngModel)]="aiHintLevel"
          >
            <option [ngValue]="1">1 — empurrão inicial</option>
            <option [ngValue]="2">2 — direção</option>
            <option [ngValue]="3">3 — quase a solução (sem entregar)</option>
          </select>
        </p>
        <p>
          <button
            type="button"
            class="btn btn-secondary"
            [disabled]="loadingAiHint()"
            (click)="requestAiHint(challenge)"
          >
            Pedir dica da IA
          </button>
        </p>
        @if (aiHint(); as hint) {
          <p class="notice" role="note">
            {{ hint.content.hint }}
            @if (hint.fallback) {
              <span class="badge">fallback offline ({{ hint.provider }})</span>
            } @else {
              <span class="badge">{{ hint.provider }} · {{ hint.model }}</span>
            }
          </p>
        }
        @if (aiHintError()) {
          <p class="notice notice-error" role="alert">{{ aiHintError() }}</p>
        }

        @if (canReviewWithAi()) {
          <h3>Revisão de código com IA</h3>
          <p>
            <button
              type="button"
              class="btn btn-secondary"
              [disabled]="loadingReview() || !code().trim()"
              (click)="requestAiReview(challenge)"
            >
              Revisar meu código com IA
            </button>
          </p>
          @if (aiReview(); as review) {
            <div class="notice" role="note">
              <p>{{ review.content.summary }}</p>
              @if (review.content.issues.length > 0) {
                <p><strong>Problemas:</strong></p>
                <ul>
                  @for (issue of review.content.issues; track issue) {
                    <li>{{ issue }}</li>
                  }
                </ul>
              }
              @if (review.content.suggestions.length > 0) {
                <p><strong>Sugestões:</strong></p>
                <ul>
                  @for (suggestion of review.content.suggestions; track suggestion) {
                    <li>{{ suggestion }}</li>
                  }
                </ul>
              }
              <p>Complexidade estimada: {{ review.content.complexity }}</p>
              @if (review.fallback) {
                <p>
                  <span class="badge">fallback offline ({{ review.provider }})</span>
                </p>
              }
            </div>
          }
          @if (aiReviewError()) {
            <p class="notice notice-error" role="alert">{{ aiReviewError() }}</p>
          }
        }
      </section>

      <section aria-labelledby="historico">
        <h2 id="historico">Minhas submissões neste desafio</h2>
        @if (submissionsError()) {
          <p class="notice notice-error" role="alert">{{ submissionsError() }}</p>
        } @else if (submissions().length === 0) {
          <p>Nenhuma submissão ainda.</p>
        } @else {
          <ul>
            @for (submission of submissions(); track submission.id) {
              <li>
                <strong>{{ submissionLabel(submission) }}</strong>
                @if (submission.createdAt) {
                  · {{ formatDateTime(submission.createdAt) }}
                }
                @if (submission.publicTestResults && submission.publicTestResults.length > 0) {
                  <ul>
                    @for (result of submission.publicTestResults; track result.name) {
                      <li>{{ result.name }}: {{ result.passed ? 'passou' : 'falhou' }}</li>
                    }
                  </ul>
                }
                @if (submission.hiddenTestsTotal !== undefined) {
                  <p>
                    Testes ocultos: {{ submission.hiddenTestsPassed ?? 0 }}/{{
                      submission.hiddenTestsTotal
                    }}
                    aprovados (nomes não são exibidos).
                  </p>
                }
                @if (submission.stdout) {
                  <p>Saída:</p>
                  <pre class="code-block" tabindex="0">{{ submission.stdout }}</pre>
                }
                @if (submission.stderr) {
                  <p>Erro:</p>
                  <pre class="code-block" tabindex="0">{{ submission.stderr }}</pre>
                }
              </li>
            }
          </ul>
        }
      </section>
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
    .notice-warning {
      background: var(--color-warning-bg);
      color: var(--color-warning);
    }
    .badge {
      padding: 0.1rem 0.5rem;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      font-size: 0.85rem;
    }
    .statement {
      white-space: pre-wrap;
    }
    .code-block {
      overflow: auto;
      padding: 0.75rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      font-family: var(--font-mono);
      white-space: pre-wrap;
      word-break: break-word;
    }
  `,
})
export class ChallengeDetailPageComponent implements OnInit, OnDestroy {
  protected readonly formatDateTime = formatDateTimePtBr;
  private readonly api = inject(ChallengeApiService);
  private readonly generationApi = inject(GenerationApiService);
  private readonly identity = inject(IdentityApiService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private pollCount = 0;

  readonly challengeId = this.route.snapshot.paramMap.get('challengeId') ?? '';
  language = 'JAVA';
  aiHintLevel: 1 | 2 | 3 = 1;

  readonly challenge = signal<PublicChallenge | null>(null);
  readonly code = signal('');
  readonly submissions = signal<readonly Submission[]>([]);
  readonly revealedHints = signal<readonly ChallengeHint[]>([]);
  readonly aiHint = signal<ArenaResponse<ArenaHintContent> | null>(null);
  readonly aiReview = signal<ArenaResponse<ArenaReviewContent> | null>(null);
  readonly loading = signal(true);
  readonly submitting = signal(false);
  readonly loadingHint = signal(false);
  readonly loadingAiHint = signal(false);
  readonly loadingReview = signal(false);
  readonly error = signal<string | null>(null);
  readonly submitError = signal<string | null>(null);
  readonly hintError = signal<string | null>(null);
  readonly aiHintError = signal<string | null>(null);
  readonly aiReviewError = signal<string | null>(null);
  readonly submissionsError = signal<string | null>(null);

  ngOnInit(): void {
    void this.load();
    if (!this.identity.permissionsLoaded()) {
      void firstValueFrom(this.identity.getMyPermissions()).catch(() => undefined);
    }
  }

  ngOnDestroy(): void {
    this.stopPolling();
  }

  difficultyLabel(challenge: PublicChallenge): string {
    return CHALLENGE_DIFFICULTY_LABELS[challenge.difficulty];
  }

  submissionLabel(submission: Submission): string {
    const status = SUBMISSION_STATUS_LABELS[submission.status];
    return submission.verdict
      ? `${status} — ${SUBMISSION_VERDICT_LABELS[submission.verdict]}`
      : status;
  }

  canReviewWithAi(): boolean {
    return this.identity.hasPermission(AI_GENERATE_PERMISSION);
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const challenge = await firstValueFrom(this.api.getChallenge(this.challengeId));
      this.challenge.set(challenge);
      if (!this.code()) {
        this.code.set(challenge.starterCode?.['JAVA'] ?? '');
      }
      await this.loadSubmissions();
    } catch (error) {
      this.error.set(friendlyProblemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async loadSubmissions(): Promise<void> {
    this.submissionsError.set(null);
    try {
      const all = await firstValueFrom(this.api.listSubmissions());
      this.submissions.set(all.filter((submission) => submission.challengeId === this.challengeId));
    } catch (error) {
      this.submissionsError.set(friendlyProblemMessage(error));
    }
  }

  async submit(challenge: PublicChallenge): Promise<void> {
    if (!challenge.executionEnabled || this.submitting() || !this.code().trim()) {
      return;
    }
    this.submitting.set(true);
    this.submitError.set(null);
    try {
      const submission = await firstValueFrom(
        this.api.submitCode(
          challenge.id,
          { language: 'JAVA', code: this.code() },
          newIdempotencyKey(),
        ),
      );
      this.toast.success('Submissão enfileirada. O resultado aparece no histórico.');
      await this.loadSubmissions();
      this.pollCount = 0;
      this.schedulePoll(submission);
    } catch (error) {
      this.submitError.set(friendlyProblemMessage(error));
    } finally {
      this.submitting.set(false);
    }
  }

  async revealNextHint(challenge: PublicChallenge): Promise<void> {
    const nextLevel = this.revealedHints().length + 1;
    if (this.loadingHint() || nextLevel > (challenge.hintsCount ?? 0)) {
      return;
    }
    this.loadingHint.set(true);
    this.hintError.set(null);
    try {
      const hint = await firstValueFrom(this.api.getHint(challenge.id, nextLevel));
      this.revealedHints.set([...this.revealedHints(), hint]);
    } catch (error) {
      this.hintError.set(friendlyProblemMessage(error));
    } finally {
      this.loadingHint.set(false);
    }
  }

  async requestAiHint(challenge: PublicChallenge): Promise<void> {
    if (this.loadingAiHint()) {
      return;
    }
    this.loadingAiHint.set(true);
    this.aiHintError.set(null);
    try {
      this.aiHint.set(
        await firstValueFrom(
          this.generationApi.requestHint({
            statement: challenge.statement.slice(0, 5000),
            level: this.aiHintLevel,
            studentCode: this.code().trim() === '' ? null : this.code().slice(0, 20000),
          }),
        ),
      );
    } catch (error) {
      this.aiHintError.set(friendlyProblemMessage(error));
    } finally {
      this.loadingAiHint.set(false);
    }
  }

  async requestAiReview(challenge: PublicChallenge): Promise<void> {
    if (this.loadingReview() || !this.code().trim()) {
      return;
    }
    this.loadingReview.set(true);
    this.aiReviewError.set(null);
    try {
      this.aiReview.set(
        await firstValueFrom(
          this.generationApi.requestReview({
            language: 'JAVA',
            code: this.code().slice(0, 50000),
            statement: challenge.statement.slice(0, 2000),
          }),
        ),
      );
    } catch (error) {
      this.aiReviewError.set(friendlyProblemMessage(error));
    } finally {
      this.loadingReview.set(false);
    }
  }

  private schedulePoll(submission: Submission): void {
    this.stopPolling();
    if (submission.status === 'COMPLETED' || this.pollCount >= MAX_POLLS) {
      return;
    }
    this.pollTimer = setTimeout(() => {
      this.pollCount += 1;
      void this.poll(submission.id);
    }, POLL_INTERVAL_MS);
  }

  private async poll(submissionId: string): Promise<void> {
    try {
      const submission = await firstValueFrom(this.api.getSubmission(submissionId));
      await this.loadSubmissions();
      this.schedulePoll(submission);
    } catch {
      // Polling é best-effort; o histórico pode ser recarregado manualmente.
    }
  }

  private stopPolling(): void {
    if (this.pollTimer !== null) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
  }
}
