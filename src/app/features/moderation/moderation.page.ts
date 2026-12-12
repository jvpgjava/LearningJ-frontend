import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { CommunityApiService } from '../community/data-access/community-api.service';
import {
  MODERATION_ACTION_LABELS,
  REPORT_REASON_LABELS,
  type Appeal,
  type CaseStatus,
  type ModerationActionType,
  type ModerationCase,
} from '../community/data-access/community.models';
import { formatDateTimePtBr } from '../../shared/format-date';

/**
 * Painel de moderação humana (C05), só com content:moderate (guard de UX;
 * backend decide). Denúncias anonimizadas; nenhuma IA remove ou bane.
 */
@Component({
  selector: 'app-moderation-page',
  imports: [FormsModule, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Moderação de conteúdo</h1>
    <p>
      Casos agrupam denúncias do mesmo conteúdo. Quem denunciou nunca é identificado aqui. Toda ação
      exige motivo e fica auditada; o autor pode recorrer.
    </p>
    @if (error()) {
      <p class="notice-error" role="alert">{{ error() }}</p>
    }

    <label>
      Filtrar casos por estado
      <select class="field-select" name="statusFilter" [(ngModel)]="statusFilter" (change)="load()">
        <option value="">Todos</option>
        <option value="OPEN">Abertos</option>
        <option value="ACTIONED">Com ação</option>
        <option value="DISMISSED">Arquivados</option>
      </select>
    </label>

    @if (loading()) {
      <app-skeleton [lines]="4" />
    } @else if (cases().length === 0) {
      <p>Nenhum caso neste filtro.</p>
    } @else {
      <ul class="cases">
        @for (moderationCase of cases(); track moderationCase.id) {
          <li>
            <strong>{{ moderationCase.targetType }}</strong>
            {{ moderationCase.targetReference ?? moderationCase.targetId ?? '' }} —
            {{ moderationCase.reportsCount }}
            {{ moderationCase.reportsCount === 1 ? 'denúncia' : 'denúncias' }} ·
            {{ statusLabel(moderationCase) }}
            <button type="button" class="btn btn-secondary" (click)="openCase(moderationCase)">
              Abrir caso
            </button>
          </li>
        }
      </ul>
    }

    @if (selected()) {
      <section aria-label="Detalhe do caso">
        <h2>Caso {{ selected()!.id }}</h2>
        <p>
          Alvo: {{ selected()!.targetType }}
          {{ selected()!.targetReference ?? selected()!.targetId ?? '' }} · estado
          {{ statusLabel(selected()!) }}
        </p>
        <h3>Denúncias (anonimizadas)</h3>
        <ul>
          @for (report of selected()!.reports; track $index) {
            <li>
              {{ reasonLabel(report.reason) }}
              @if (report.details) {
                — {{ report.details }}
              }
              ({{ formatDateTime(report.createdAt) }})
            </li>
          }
        </ul>
        <h3>Ações anteriores</h3>
        @if (selected()!.actions.length === 0) {
          <p>Nenhuma ação ainda.</p>
        } @else {
          <ul>
            @for (action of selected()!.actions; track action.id) {
              <li>
                {{ actionLabel(action.action) }} — {{ action.reason }} ({{
                  formatDateTime(action.createdAt)
                }})
              </li>
            }
          </ul>
        }
        <form (ngSubmit)="act()" aria-label="Aplicar ação de moderação">
          <label>
            Ação proporcional
            <select class="field-select" name="action" [(ngModel)]="action">
              @for (option of actionOptions; track option.value) {
                <option [value]="option.value">{{ option.label }}</option>
              }
            </select>
          </label>
          <label>
            Motivo (obrigatório, visível ao autor)
            <textarea
              class="field-textarea"
              name="reason"
              [(ngModel)]="reason"
              maxlength="2000"
              rows="2"
              required
            ></textarea>
          </label>
          <button type="submit" class="btn btn-primary" [disabled]="busy()">Aplicar ação</button>
        </form>
      </section>
    }

    <h2>Recursos pendentes</h2>
    @if (appeals().length === 0) {
      <p>Nenhum recurso pendente.</p>
    } @else {
      <ul class="appeals">
        @for (appeal of appeals(); track appeal.id) {
          <li>
            <p>
              Recurso do caso {{ appeal.caseId }}: {{ appeal.reason }} ({{
                formatDateTime(appeal.createdAt)
              }})
            </p>
            <label>
              Motivo da decisão
              <input
                class="field-input"
                [name]="'decision-' + appeal.id"
                [(ngModel)]="decisionReasons[appeal.id]"
                maxlength="2000"
              />
            </label>
            <button
              type="button"
              class="btn btn-secondary"
              [disabled]="busy()"
              (click)="decide(appeal, 'UPHELD')"
            >
              Manter ação
            </button>
            <button
              type="button"
              class="btn btn-primary"
              [disabled]="busy()"
              (click)="decide(appeal, 'OVERTURNED')"
            >
              Aceitar recurso e restaurar
            </button>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    form {
      display: grid;
      gap: 0.75rem;
      max-width: 36rem;
      margin: 1rem 0;
    }
    .cases,
    .appeals {
      list-style: none;
      padding-left: 0;
    }
    .cases > li,
    .appeals > li {
      padding: 0.75rem 1rem;
      margin-bottom: 0.75rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
    }
    .notice-error {
      color: var(--color-danger);
    }
  `,
})
export class ModerationPageComponent implements OnInit {
  protected readonly formatDateTime = formatDateTimePtBr;
  private readonly api = inject(CommunityApiService);
  private readonly toast = inject(ToastService);

  readonly cases = signal<readonly ModerationCase[]>([]);
  readonly appeals = signal<readonly Appeal[]>([]);
  readonly selected = signal<ModerationCase | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  statusFilter: CaseStatus | '' = 'OPEN';
  action: ModerationActionType = 'HIDE_CONTENT';
  reason = '';
  decisionReasons: Record<string, string> = {};
  readonly actionOptions = (Object.keys(MODERATION_ACTION_LABELS) as ModerationActionType[]).map(
    (value) => ({ value, label: MODERATION_ACTION_LABELS[value] }),
  );

  ngOnInit(): void {
    void this.load();
  }

  statusLabel(moderationCase: ModerationCase): string {
    return { OPEN: 'aberto', ACTIONED: 'com ação', DISMISSED: 'arquivado' }[moderationCase.status];
  }

  reasonLabel(reason: keyof typeof REPORT_REASON_LABELS): string {
    return REPORT_REASON_LABELS[reason];
  }

  actionLabel(action: ModerationActionType): string {
    return MODERATION_ACTION_LABELS[action];
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [cases, appeals] = await Promise.all([
        firstValueFrom(this.api.moderationCases(this.statusFilter || undefined)),
        firstValueFrom(this.api.pendingAppeals()),
      ]);
      this.cases.set(cases);
      this.appeals.set(appeals);
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async openCase(moderationCase: ModerationCase): Promise<void> {
    this.error.set(null);
    try {
      this.selected.set(await firstValueFrom(this.api.moderationCase(moderationCase.id)));
    } catch (error) {
      this.error.set(problemMessage(error));
    }
  }

  async act(): Promise<void> {
    const selected = this.selected();
    if (!selected) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      const updated = await firstValueFrom(
        this.api.moderationAction(selected.id, this.action, this.reason.trim()),
      );
      this.selected.set(updated);
      this.reason = '';
      this.cases.update((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      this.toast.success('Ação de moderação aplicada e auditada.');
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  async decide(appeal: Appeal, decision: 'UPHELD' | 'OVERTURNED'): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(
        this.api.decideAppeal(
          appeal.id,
          decision,
          this.decisionReasons[appeal.id]?.trim() || undefined,
        ),
      );
      this.appeals.update((current) => current.filter((item) => item.id !== appeal.id));
      this.toast.success(
        decision === 'OVERTURNED' ? 'Recurso aceito; conteúdo restaurado.' : 'Ação mantida.',
      );
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
