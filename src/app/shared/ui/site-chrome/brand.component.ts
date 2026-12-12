import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-brand',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="brand" routerLink="/" aria-label="LearningJ — página inicial">
      <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        <path
          d="M20 2 35 11v18L20 38 5 29V11Z"
          fill="none"
          stroke="var(--color-primary)"
          stroke-width="2.6"
          stroke-linejoin="round"
        />
        <path
          d="M14.5 12v13.5h11"
          fill="none"
          stroke="var(--color-text)"
          stroke-width="3.2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <circle cx="28.5" cy="12" r="2.4" fill="var(--color-accent)" />
      </svg>
      <span>Learning<span class="accent">J</span></span>
    </a>
  `,
  styles: `
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      flex-shrink: 0;
      color: var(--color-text);
      font-size: 1.32rem;
      font-weight: 800;
      letter-spacing: -0.03em;
      text-decoration: none;
      min-height: 2.75rem;
    }
    .brand svg {
      width: 1.9rem;
      height: 1.9rem;
    }
    .accent {
      color: var(--color-primary);
    }
  `,
})
export class BrandComponent {}
