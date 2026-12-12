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
  type ActionAgainstMe,
  type MyReport,
} from '../community/data-access/community.models';
import { formatDateTimePtBr } from '../../shared/format-date';

/** Minhas denúncias, ações contra meu conteúdo e recurso do autor (C05). */
@Component({
  selector: 'app-my-moderation-page',
  imports: [FormsModule, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Minhas denúncias e recursos</h1>
    @if (loading()) {
      <app-skeleton [lines]="4" />
    } @else if (error()) {
      <p class="notice-error" role="alert">{{ error() }}</p>
      <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
    } @else {
      <h2>Denúncias que fiz</h2>
      @if (reports().length === 0) {
        <p>Você ainda não denunciou conteúdo.</p>
      } @else {
        <ul>
          @for (report of reports(); track report.id) {
            <li>
              {{ report.targetType }} — {{ reasonLabel(report) }} · caso
              {{ caseStatusLabel(report) }} · {{ formatDateTime(report.createdAt) }}
            </li>
          }
        </ul>
      }

      <h2>Ações de moderação contra meu conteúdo</h2>
      <p>A identidade de quem denunciou nunca é mostrada.</p>
      @if (actions().length === 0) {
        <p>Nenhuma ação de moderação contra o seu conteúdo.</p>
      } @else {
        <ul class="actions-list">
          @for (action of actions(); track action.actionId) {
            <li>
              <strong>{{ actionLabel(action) }}</strong> em {{ action.targetType }} —
              {{ action.reason }} ({{ formatDateTime(action.createdAt) }})
              @if (action.action === 'HIDE_CONTENT' || action.action === 'REMOVE_CONTENT') {
                <form (ngSubmit)="appeal(action)" aria-label="Recorrer da ação de moderação">
                  <label>
                    Motivo do recurso
                    <textarea
                      class="field-textarea"
                      [name]="'appeal-' + action.caseId"
                      [(ngModel)]="appealReasons[action.caseId]"
                      maxlength="2000"
                      rows="2"
                      required
                    ></textarea>
                  </label>
                  <button type="submit" class="btn btn-secondary" [disabled]="busy()">
                    Enviar recurso
                  </button>
                </form>
              }
            </li>
          }
        </ul>
      }
    }
  `,
  styles: `
    form {
      display: grid;
      gap: 0.5rem;
      margin-top: 0.5rem;
      max-width: 32rem;
    }
    .notice-error {
      color: var(--color-danger);
    }
  `,
})
export class MyModerationPageComponent implements OnInit {
  protected readonly formatDateTime = formatDateTimePtBr;
  private readonly api = inject(CommunityApiService);
  private readonly toast = inject(ToastService);

  readonly reports = signal<readonly MyReport[]>([]);
  readonly actions = signal<readonly ActionAgainstMe[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  appealReasons: Record<string, string> = {};

  ngOnInit(): void {
    void this.load();
  }

  reasonLabel(report: MyReport): string {
    return REPORT_REASON_LABELS[report.reason];
  }

  caseStatusLabel(report: MyReport): string {
    return { OPEN: 'aberto', ACTIONED: 'com ação', DISMISSED: 'arquivado' }[report.caseStatus];
  }

  actionLabel(action: ActionAgainstMe): string {
    return MODERATION_ACTION_LABELS[action.action];
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [reports, actions] = await Promise.all([
        firstValueFrom(this.api.myReports()),
        firstValueFrom(this.api.actionsAgainstMe()),
      ]);
      this.reports.set(reports);
      this.actions.set(actions);
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async appeal(action: ActionAgainstMe): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(
        this.api.appeal(action.caseId, (this.appealReasons[action.caseId] ?? '').trim()),
      );
      this.appealReasons[action.caseId] = '';
      this.toast.success('Recurso enviado para análise humana.');
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
