import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../../core/http/problem-details';
import { ToastService } from '../../../core/toast/toast.service';
import { CommunityApiService } from '../data-access/community-api.service';
import {
  REPORT_REASON_LABELS,
  type ReportReason,
  type ReportTargetType,
} from '../data-access/community.models';

/** Denúncia (C05): identidade do denunciante nunca é exposta ao autor. */
@Component({
  selector: 'app-report-button',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!open()) {
      <button type="button" class="btn btn-ghost" (click)="open.set(true)">Denunciar</button>
    } @else {
      <form (ngSubmit)="submit()" aria-label="Formulário de denúncia">
        <label>
          Motivo da denúncia
          <select class="field-select" name="reason" [(ngModel)]="reason" required>
            @for (option of reasons; track option.value) {
              <option [value]="option.value">{{ option.label }}</option>
            }
          </select>
        </label>
        <label>
          Detalhes (opcional)
          <textarea
            class="field-textarea"
            name="details"
            [(ngModel)]="details"
            maxlength="2000"
            rows="2"
          ></textarea>
        </label>
        @if (error()) {
          <p class="notice-error" role="alert">{{ error() }}</p>
        }
        <button type="submit" class="btn btn-secondary" [disabled]="sending()">
          Enviar denúncia
        </button>
        <button type="button" class="btn btn-ghost" (click)="open.set(false)">Cancelar</button>
      </form>
    }
  `,
  styles: `
    form {
      display: grid;
      gap: 0.5rem;
      margin-top: 0.5rem;
    }
    .notice-error {
      color: var(--color-danger);
    }
  `,
})
export class ReportButtonComponent {
  private readonly api = inject(CommunityApiService);
  private readonly toast = inject(ToastService);

  readonly targetType = input.required<ReportTargetType>();
  readonly targetId = input<string | null>(null);
  readonly targetReference = input<string | null>(null);

  readonly open = signal(false);
  readonly sending = signal(false);
  readonly error = signal<string | null>(null);
  reason: ReportReason = 'SPAM';
  details = '';
  readonly reasons = (Object.keys(REPORT_REASON_LABELS) as ReportReason[]).map((value) => ({
    value,
    label: REPORT_REASON_LABELS[value],
  }));

  async submit(): Promise<void> {
    this.sending.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(
        this.api.report({
          targetType: this.targetType(),
          targetId: this.targetId() ?? undefined,
          targetReference: this.targetReference() ?? undefined,
          reason: this.reason,
          details: this.details.trim() || undefined,
        }),
      );
      this.toast.success('Denúncia enviada. A moderação é humana e sua identidade não é exposta.');
      this.open.set(false);
      this.details = '';
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.sending.set(false);
    }
  }
}
