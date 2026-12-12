import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { AiApiService } from '../ai/data-access/ai-api.service';
import type { AiPolicy } from '../ai/data-access/ai.models';
import { formatDateTimePtBr } from '../../shared/format-date';

/**
 * Políticas de quota de IA (permissão real `ai:manage`; o backend nega
 * 403 sem ela). Limites espelham a validação do ai-service.
 */
@Component({
  selector: 'app-ai-policies-page',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Políticas de IA</h1>
    <p class="meta">
      Orçamentos diários do tutor por usuário. A permissão exigida é
      <code>ai:manage</code>; sem ela o backend responde 403.
    </p>

    @if (loading()) {
      <p role="status">Carregando política…</p>
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
      </p>
    } @else {
      <form (submit)="onSave($event)" novalidate>
        <label>
          Orçamento diário de tokens (mínimo 1)
          <input
            class="field-input"
            type="number"
            name="dailyTokenBudget"
            min="1"
            [(ngModel)]="dailyTokenBudget"
            required
          />
        </label>
        <label>
          Orçamento diário de requisições (mínimo 1)
          <input
            class="field-input"
            type="number"
            name="dailyRequestBudget"
            min="1"
            [(ngModel)]="dailyRequestBudget"
            required
          />
        </label>
        <label>
          Máximo de respostas simultâneas por usuário (1–20)
          <input
            class="field-input"
            type="number"
            name="maxConcurrentPerUser"
            min="1"
            max="20"
            [(ngModel)]="maxConcurrentPerUser"
            required
          />
        </label>
        <label>
          Máximo de tokens por resposta (64–8192)
          <input
            class="field-input"
            type="number"
            name="maxOutputTokens"
            min="64"
            max="8192"
            [(ngModel)]="maxOutputTokens"
            required
          />
        </label>
        @if (policy()?.updatedAt) {
          <p class="meta">Última atualização: {{ formatDateTime(policy()?.updatedAt) }}</p>
        }
        <p>
          <button type="submit" class="btn btn-primary" [disabled]="saving()">
            {{ saving() ? 'Salvando…' : 'Salvar política' }}
          </button>
        </p>
      </form>
    }
  `,
  styles: `
    .meta {
      color: var(--color-text-muted);
    }

    form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      max-width: 32rem;
    }

    form label {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      font-weight: 600;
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
export class AiPoliciesPageComponent implements OnInit {
  protected readonly formatDateTime = formatDateTimePtBr;
  private readonly ai = inject(AiApiService);
  private readonly toast = inject(ToastService);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly saving = signal(false);
  readonly policy = signal<AiPolicy | null>(null);

  dailyTokenBudget: number | null = null;
  dailyRequestBudget: number | null = null;
  maxConcurrentPerUser: number | null = null;
  maxOutputTokens: number | null = null;

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.apply(await firstValueFrom(this.ai.getPolicy()));
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async onSave(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const request = {
      dailyTokenBudget: this.dailyTokenBudget,
      dailyRequestBudget: this.dailyRequestBudget,
      maxConcurrentPerUser: this.maxConcurrentPerUser,
      maxOutputTokens: this.maxOutputTokens,
    };
    if (
      request.dailyTokenBudget === null ||
      request.dailyTokenBudget < 1 ||
      request.dailyRequestBudget === null ||
      request.dailyRequestBudget < 1 ||
      request.maxConcurrentPerUser === null ||
      request.maxConcurrentPerUser < 1 ||
      request.maxConcurrentPerUser > 20 ||
      request.maxOutputTokens === null ||
      request.maxOutputTokens < 64 ||
      request.maxOutputTokens > 8192
    ) {
      this.toast.error(
        'Confira os limites: tokens/requisições ≥ 1, simultâneas 1–20, saída 64–8192.',
      );
      return;
    }
    this.saving.set(true);
    try {
      this.apply(
        await firstValueFrom(
          this.ai.updatePolicy({
            dailyTokenBudget: request.dailyTokenBudget,
            dailyRequestBudget: request.dailyRequestBudget,
            maxConcurrentPerUser: request.maxConcurrentPerUser,
            maxOutputTokens: request.maxOutputTokens,
          }),
        ),
      );
      this.toast.success('Política de IA atualizada.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  private apply(policy: AiPolicy): void {
    this.policy.set(policy);
    this.dailyTokenBudget = policy.dailyTokenBudget;
    this.dailyRequestBudget = policy.dailyRequestBudget;
    this.maxConcurrentPerUser = policy.maxConcurrentPerUser;
    this.maxOutputTokens = policy.maxOutputTokens;
  }
}
