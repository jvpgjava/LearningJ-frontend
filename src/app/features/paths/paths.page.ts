import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { PathApiService } from '../education/data-access/path-api.service';
import type { PathResponse } from '../education/data-access/assessment.models';
import { PATH_STATUS_LABELS } from '../education/data-access/assessment.models';

/** Trilhas publicadas (E07). */
@Component({
  selector: 'app-paths-page',
  imports: [RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Trilhas de aprendizagem</h1>

    @if (loading()) {
      <app-skeleton [lines]="4" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
      </p>
    } @else if (paths().length === 0) {
      <p>Nenhuma trilha publicada.</p>
    } @else {
      <ul>
        @for (path of paths(); track path.id) {
          <li>
            <a [routerLink]="['/trilhas', path.id]">{{ path.title }}</a>
            — {{ statusLabel(path.status) }}
            @if (path.description) {
              <p>{{ path.description }}</p>
            }
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .notice {
      padding: 0.75rem 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--color-border);
    }

    .notice-error {
      background: var(--color-danger-bg);
      color: var(--color-danger);
    }
  `,
})
export class PathsPageComponent implements OnInit {
  private readonly api = inject(PathApiService);

  readonly paths = signal<readonly PathResponse[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    void this.load();
  }

  statusLabel(status: PathResponse['status']): string {
    return PATH_STATUS_LABELS[status];
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.paths.set(await firstValueFrom(this.api.listPaths()));
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
}
