import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ErrorService } from '../../../core/errors/error.service';

@Component({
  selector: 'app-error-boundary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (errorService.error(); as error) {
      <div class="error-fallback" role="alert">
        <h1>Algo deu errado</h1>
        <p>
          Ocorreu um erro inesperado. Nenhum dado foi enviado por causa deste erro. Tente novamente
          ou recarregue a página.
        </p>
        <p class="error-detail">{{ error.message }}</p>
        <button type="button" class="btn btn-primary" (click)="errorService.clear()">
          Tentar novamente
        </button>
      </div>
    } @else {
      <ng-content />
    }
  `,
  styles: `
    .error-fallback {
      max-width: 40rem;
      margin: 4rem auto;
      padding: 2rem;
      border: 1px solid var(--color-danger);
      border-radius: var(--radius-lg);
      background: var(--color-danger-bg);
    }

    .error-detail {
      font-family: var(--font-mono);
      font-size: 0.875rem;
      overflow-wrap: anywhere;
    }
  `,
})
export class ErrorBoundaryComponent {
  readonly errorService = inject(ErrorService);
}
