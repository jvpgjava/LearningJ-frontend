import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from './toast.service';

@Component({
  selector: 'app-toast',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toast-region" role="status" aria-live="polite">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast toast-{{ toast.kind }}">
          <span>{{ toast.message }}</span>
          <button
            type="button"
            class="toast-close"
            (click)="toastService.dismiss(toast.id)"
            [attr.aria-label]="'Fechar notificação: ' + toast.message"
          >
            ×
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .toast-region {
      position: fixed;
      right: 1rem;
      bottom: 1rem;
      z-index: 200;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      max-width: min(24rem, calc(100vw - 2rem));
    }

    .toast {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.75rem 1rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface-raised);
      box-shadow: var(--shadow-md);
    }

    .toast-success {
      border-left: 4px solid var(--color-success);
    }

    .toast-info {
      border-left: 4px solid var(--color-primary);
    }

    .toast-warning {
      border-left: 4px solid var(--color-warning);
    }

    .toast-error {
      border-left: 4px solid var(--color-danger);
    }

    .toast-close {
      flex-shrink: 0;
      min-width: 2.25rem;
      min-height: 2.25rem;
      border: none;
      border-radius: var(--radius-sm);
      background: transparent;
      color: inherit;
      font-size: 1.25rem;
      cursor: pointer;
    }
  `,
})
export class ToastComponent {
  readonly toastService = inject(ToastService);
}
