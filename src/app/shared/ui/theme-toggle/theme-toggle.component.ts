import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ThemeService } from '../../../core/theme/theme.service';

@Component({
  selector: 'app-theme-toggle',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="btn btn-secondary theme-toggle"
      (click)="themeService.toggle()"
      [attr.aria-label]="
        themeService.effectiveTheme() === 'dark'
          ? 'Mudar para o tema claro'
          : 'Mudar para o tema escuro'
      "
      [attr.aria-pressed]="themeService.effectiveTheme() === 'dark'"
    >
      @if (themeService.effectiveTheme() === 'dark') {
        <span aria-hidden="true">☀</span> Tema claro
      } @else {
        <span aria-hidden="true">☾</span> Tema escuro
      }
    </button>
  `,
  styles: `
    .theme-toggle {
      min-height: 2.5rem;
      padding: 0.45rem 0.85rem;
      border-radius: var(--radius-pill);
      white-space: nowrap;
    }
  `,
})
export class ThemeToggleComponent {
  readonly themeService = inject(ThemeService);
}
