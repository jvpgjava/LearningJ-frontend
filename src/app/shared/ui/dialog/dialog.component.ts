import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';

@Component({
  selector: 'app-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialogRef
      class="dialog"
      aria-labelledby="dialog-title"
      (close)="closed.emit()"
      (click)="onBackdropClick($event)"
    >
      <div class="dialog-header">
        <h2 id="dialog-title">{{ title() }}</h2>
        <button
          type="button"
          class="btn btn-ghost dialog-close"
          (click)="close()"
          aria-label="Fechar diálogo"
        >
          ×
        </button>
      </div>
      <ng-content />
    </dialog>
  `,
  styles: `
    .dialog {
      width: min(32rem, calc(100vw - 2rem));
      padding: 1.5rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background: var(--color-surface-raised);
      color: var(--color-text);
      box-shadow: var(--shadow-lg);
    }

    .dialog::backdrop {
      background: rgb(0 0 0 / 0.55);
    }

    .dialog-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1rem;
    }

    .dialog-header h2 {
      margin: 0;
      font-size: 1.25rem;
    }

    .dialog-close {
      min-width: 2.5rem;
      min-height: 2.5rem;
      font-size: 1.25rem;
    }
  `,
})
export class DialogComponent {
  readonly title = input.required<string>();
  closed = output<void>();

  private readonly dialogRef = viewChild.required<ElementRef<HTMLDialogElement>>('dialogRef');

  open(): void {
    const dialog = this.dialogRef().nativeElement;
    if (dialog.open) {
      return;
    }
    if (typeof dialog.showModal === 'function') {
      try {
        dialog.showModal();
        return;
      } catch {
        // Ambiente sem suporte a showModal (ex.: jsdom): abre como diálogo não modal.
      }
    }
    dialog.setAttribute('open', '');
  }

  close(): void {
    const dialog = this.dialogRef().nativeElement;
    if (!dialog.open) {
      return;
    }
    if (typeof dialog.close === 'function') {
      try {
        dialog.close();
        return;
      } catch {
        // Segue para a remoção manual do atributo abaixo.
      }
    }
    dialog.removeAttribute('open');
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === this.dialogRef().nativeElement) {
      this.close();
    }
  }
}
