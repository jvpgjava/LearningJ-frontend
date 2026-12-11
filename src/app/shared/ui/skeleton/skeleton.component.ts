import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="skeleton-group" role="status" [attr.aria-label]="label()">
      @for (line of linesArray(); track $index) {
        <div class="skeleton-line" aria-hidden="true"></div>
      }
      <span class="visually-hidden">{{ label() }}</span>
    </div>
  `,
  styles: `
    .skeleton-group {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .skeleton-line {
      height: 1rem;
      border-radius: var(--radius-sm);
      background: var(--color-skeleton);
    }

    .skeleton-line:last-child {
      width: 60%;
    }

    @media (prefers-reduced-motion: no-preference) {
      .skeleton-line {
        animation: skeleton-pulse 1.5s ease-in-out infinite alternate;
      }

      @keyframes skeleton-pulse {
        from {
          opacity: 1;
        }

        to {
          opacity: 0.55;
        }
      }
    }
  `,
})
export class SkeletonComponent {
  readonly lines = input(3);
  readonly label = input('Carregando conteúdo…');

  readonly linesArray = computed(() => Array.from({ length: Math.max(1, this.lines()) }));
}
