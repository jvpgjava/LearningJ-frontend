import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { newIdempotencyKey } from '../../../core/http/idempotency';
import { friendlyProblemMessage } from '../../../core/http/problem-details';
import { ToastService } from '../../../core/toast/toast.service';
import { SkeletonComponent } from '../../../shared/ui/skeleton/skeleton.component';
import { GenerationApiService } from '../data-access/generation-api.service';
import type {
  GenerationDifficulty,
  GenerationJob,
  GenerationKind,
} from '../data-access/generation.models';
import {
  GENERATION_KIND_LABELS,
  GENERATION_STATUS_LABELS,
  isGenerationInProgress,
} from '../data-access/generation.models';

const MAX_POLLS = 20;
const POLL_INTERVAL_MS = 3000;

/**
 * Autoria com IA (F05/A05-A06, permissão ai:generate): cria jobs de geração
 * estruturada, acompanha com polling limitado, revisão humana obrigatória e
 * importação como rascunho — nunca publicação automática. Conteúdo do
 * modelo é exibido como texto; gabarito só aparece aqui, para o dono.
 * Fallback offline é rotulado como tal.
 */
@Component({
  selector: 'app-ai-authoring-page',
  imports: [FormsModule, RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Autoria com IA</h1>
    <p>
      Gere rascunhos de questões, aulas, flashcards, resumos, planos de estudo e desafios. Todo
      resultado passa por revisão humana e é importado como rascunho — nada é publicado
      automaticamente.
    </p>
    <p><a routerLink="/creator">← Creator Studio</a></p>

    <section aria-labelledby="nova-geracao">
      <h2 id="nova-geracao">Nova geração</h2>
      <form (ngSubmit)="create()">
        <p>
          <label for="kind">Tipo de conteúdo</label>
          <select id="kind" class="field-select" name="kind" [(ngModel)]="kind">
            @for (option of kindOptions; track option.value) {
              <option [value]="option.value">{{ option.label }}</option>
            }
          </select>
        </p>
        <p>
          <label for="topic">Tema</label>
          <input
            id="topic"
            class="field-input"
            name="topic"
            maxlength="500"
            required
            [(ngModel)]="topic"
          />
        </p>
        <p>
          <label for="difficulty">Dificuldade (opcional)</label>
          <select id="difficulty" class="field-select" name="difficulty" [(ngModel)]="difficulty">
            <option value="">Sem preferência</option>
            <option value="EASY">Fácil</option>
            <option value="MEDIUM">Médio</option>
            <option value="HARD">Difícil</option>
          </select>
        </p>
        @if (kind === 'CHALLENGE') {
          <p>
            <label for="language">Linguagem do desafio</label>
            <select id="language" class="field-select" name="language" [(ngModel)]="language">
              <option value="JAVA">Java</option>
            </select>
          </p>
        }
        <p>
          <button type="submit" class="btn btn-primary" [disabled]="creating() || !topic.trim()">
            {{ creating() ? 'Enviando…' : 'Gerar rascunho' }}
          </button>
        </p>
      </form>
      @if (createError()) {
        <p class="notice notice-error" role="alert">{{ createError() }}</p>
      }
    </section>

    <section aria-labelledby="meus-jobs">
      <h2 id="meus-jobs">Minhas gerações</h2>
      @if (loading()) {
        <app-skeleton [lines]="4" />
      } @else if (listError()) {
        <p class="notice notice-error" role="alert">{{ listError() }}</p>
        <p>
          <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
        </p>
      } @else if (jobs().length === 0) {
        <p>Nenhuma geração ainda. Crie a primeira acima.</p>
      } @else {
        <ul>
          @for (job of jobs(); track job.id) {
            <li>
              <strong>{{ kindLabel(job.kind) }}</strong> — {{ job.topic }} ·
              {{ statusLabel(job) }}
              @if (job.fallback) {
                <span class="badge">fallback offline</span>
              }
              <button type="button" class="btn btn-secondary" (click)="select(job.id)">
                Detalhes
              </button>
            </li>
          }
        </ul>
      }
    </section>

    @if (selected(); as job) {
      <section aria-labelledby="detalhe-job">
        <h2 id="detalhe-job">Detalhe: {{ kindLabel(job.kind) }} — {{ job.topic }}</h2>
        <p>
          Status: <strong>{{ statusLabel(job) }}</strong>
          @if (job.provider) {
            · Provedor: {{ job.provider }} · Modelo: {{ job.model }}
          }
          · Prompt: {{ job.promptVersion }}
        </p>
        @if (job.fallback) {
          <p class="notice notice-warning" role="note">
            Resultado do gerador offline determinístico (fallback), não de um modelo de IA real.
            Revise com atenção antes de aprovar.
          </p>
        }
        @if (job.errorCode) {
          <p class="notice notice-error" role="alert">Erro da geração: {{ job.errorCode }}</p>
        }
        @if (job.importedId) {
          <p>
            Importado como rascunho (id {{ job.importedId }}). Ele ainda precisa de edição e
            publicação manual.
          </p>
        }
        @if (job.content) {
          <h3>Conteúdo gerado (rascunho)</h3>
          <pre class="content-preview" tabindex="0">{{ contentText(job) }}</pre>
        }
        @if (job.answerKey && job.answerKey.length > 0) {
          <h3>Gabarito (visível só para você, na revisão)</h3>
          <ul>
            @for (entry of job.answerKey; track entry.index) {
              <li>
                Questão {{ entry.index + 1 }}: alternativa {{ entry.correctIndex + 1 }} —
                {{ entry.explanation }}
              </li>
            }
          </ul>
        }

        @if (actionError()) {
          <p class="notice notice-error" role="alert">{{ actionError() }}</p>
        }

        <div class="actions">
          @if (inProgress(job)) {
            <button
              type="button"
              class="btn btn-danger"
              [disabled]="acting()"
              (click)="cancel(job)"
            >
              Cancelar geração
            </button>
          }
          @if (job.status === 'PENDING_REVIEW') {
            <p>
              <label for="review-note">Nota da revisão (opcional)</label>
              <input
                id="review-note"
                class="field-input"
                name="reviewNote"
                maxlength="1000"
                [(ngModel)]="reviewNote"
              />
            </p>
            <button
              type="button"
              class="btn btn-primary"
              [disabled]="acting()"
              (click)="review(job, true)"
            >
              Aprovar rascunho
            </button>
            <button
              type="button"
              class="btn btn-danger"
              [disabled]="acting()"
              (click)="review(job, false)"
            >
              Rejeitar
            </button>
          }
          @if (job.status === 'APPROVED') {
            <button
              type="button"
              class="btn btn-primary"
              [disabled]="acting()"
              (click)="importJob(job)"
            >
              Importar como rascunho
            </button>
          }
          <button
            type="button"
            class="btn btn-secondary"
            [disabled]="acting()"
            (click)="refresh(job.id)"
          >
            Atualizar status
          </button>
        </div>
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
    .content-preview {
      max-height: 24rem;
      overflow: auto;
      padding: 1rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      font-family: var(--font-mono);
      white-space: pre-wrap;
      word-break: break-word;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: end;
    }
  `,
})
export class AiAuthoringPageComponent implements OnInit, OnDestroy {
  private readonly api = inject(GenerationApiService);
  private readonly toast = inject(ToastService);
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private pollCount = 0;

  readonly kindOptions = (Object.keys(GENERATION_KIND_LABELS) as GenerationKind[]).map((value) => ({
    value,
    label: GENERATION_KIND_LABELS[value],
  }));

  kind: GenerationKind = 'QUIZ';
  topic = '';
  difficulty: GenerationDifficulty | '' = '';
  language = 'JAVA';
  reviewNote = '';

  readonly jobs = signal<readonly GenerationJob[]>([]);
  readonly selected = signal<GenerationJob | null>(null);
  readonly loading = signal(true);
  readonly creating = signal(false);
  readonly acting = signal(false);
  readonly listError = signal<string | null>(null);
  readonly createError = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);

  ngOnInit(): void {
    void this.load();
  }

  ngOnDestroy(): void {
    this.stopPolling();
  }

  kindLabel(kind: GenerationKind): string {
    return GENERATION_KIND_LABELS[kind];
  }

  statusLabel(job: GenerationJob): string {
    return GENERATION_STATUS_LABELS[job.status];
  }

  inProgress(job: GenerationJob): boolean {
    return isGenerationInProgress(job.status);
  }

  contentText(job: GenerationJob): string {
    return JSON.stringify(job.content ?? {}, null, 2);
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.listError.set(null);
    try {
      this.jobs.set(await firstValueFrom(this.api.listGenerations()));
    } catch (error) {
      this.listError.set(friendlyProblemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async create(): Promise<void> {
    if (!this.topic.trim() || this.creating()) {
      return;
    }
    this.creating.set(true);
    this.createError.set(null);
    try {
      const job = await firstValueFrom(
        this.api.createGeneration(
          {
            kind: this.kind,
            topic: this.topic.trim(),
            difficulty: this.difficulty === '' ? null : this.difficulty,
            language: this.kind === 'CHALLENGE' ? this.language : null,
          },
          newIdempotencyKey(),
        ),
      );
      this.toast.success('Geração enfileirada. Acompanhe o status abaixo.');
      this.topic = '';
      await this.load();
      await this.select(job.id);
    } catch (error) {
      this.createError.set(friendlyProblemMessage(error));
    } finally {
      this.creating.set(false);
    }
  }

  async select(jobId: string): Promise<void> {
    this.actionError.set(null);
    try {
      const job = await firstValueFrom(this.api.getGeneration(jobId));
      this.selected.set(job);
      this.pollCount = 0;
      this.schedulePoll(job);
    } catch (error) {
      this.actionError.set(friendlyProblemMessage(error));
    }
  }

  async refresh(jobId: string): Promise<void> {
    await this.select(jobId);
    await this.load();
  }

  async cancel(job: GenerationJob): Promise<void> {
    await this.act(() => firstValueFrom(this.api.cancelGeneration(job.id)), 'Geração cancelada.');
  }

  async review(job: GenerationJob, approve: boolean): Promise<void> {
    const note = this.reviewNote.trim() === '' ? null : this.reviewNote.trim();
    await this.act(
      () => firstValueFrom(this.api.reviewGeneration(job.id, { approve, note })),
      approve ? 'Rascunho aprovado. Importe quando quiser.' : 'Rascunho rejeitado.',
    );
    this.reviewNote = '';
  }

  async importJob(job: GenerationJob): Promise<void> {
    await this.act(
      () => firstValueFrom(this.api.importGeneration(job.id)),
      'Importado como rascunho. Nada foi publicado.',
    );
  }

  private async act(run: () => Promise<GenerationJob>, successMessage: string): Promise<void> {
    if (this.acting()) {
      return;
    }
    this.acting.set(true);
    this.actionError.set(null);
    try {
      const job = await run();
      this.selected.set(job);
      this.toast.success(successMessage);
      await this.load();
      this.pollCount = 0;
      this.schedulePoll(job);
    } catch (error) {
      this.actionError.set(friendlyProblemMessage(error));
    } finally {
      this.acting.set(false);
    }
  }

  private schedulePoll(job: GenerationJob): void {
    this.stopPolling();
    if (!isGenerationInProgress(job.status) || this.pollCount >= MAX_POLLS) {
      return;
    }
    this.pollTimer = setTimeout(() => {
      this.pollCount += 1;
      void this.poll(job.id);
    }, POLL_INTERVAL_MS);
  }

  private async poll(jobId: string): Promise<void> {
    try {
      const job = await firstValueFrom(this.api.getGeneration(jobId));
      if (this.selected()?.id !== jobId) {
        return;
      }
      this.selected.set(job);
      if (!isGenerationInProgress(job.status)) {
        await this.load();
      }
      this.schedulePoll(job);
    } catch {
      // Polling é best-effort; o botão Atualizar continua disponível.
    }
  }

  private stopPolling(): void {
    if (this.pollTimer !== null) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
  }
}
