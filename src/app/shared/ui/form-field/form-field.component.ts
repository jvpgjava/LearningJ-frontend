import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-form-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="field">
      <label class="field-label" [for]="controlId()">
        {{ label() }}
        @if (required()) {
          <span aria-hidden="true">*</span>
          <span class="visually-hidden">(obrigatório)</span>
        }
      </label>
      <ng-content />
      @if (error()) {
        <p class="field-error" [id]="controlId() + '-error'" role="alert">{{ error() }}</p>
      } @else if (hint()) {
        <p class="field-hint" [id]="controlId() + '-hint'">{{ hint() }}</p>
      }
    </div>
  `,
  styles: `
    .field {
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
    }

    .field-label {
      font-weight: 600;
    }

    .field-error {
      margin: 0;
      color: var(--color-danger);
      font-weight: 600;
    }

    .field-hint {
      margin: 0;
      color: var(--color-text-muted);
      font-size: 0.875rem;
    }
  `,
})
export class FormFieldComponent {
  readonly controlId = input.required<string>();
  readonly label = input.required<string>();
  readonly hint = input<string>();
  readonly error = input<string>();
  readonly required = input(false);
}
