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
    <div class="page-head">
      <p class="eyebrow">Aprenda em sequência</p>
      <h1>Trilhas de aprendizagem</h1>
      <p class="lead">Sequências guiadas para sair do zero e chegar a um projeto completo.</p>
    </div>

    @if (loading()) {
      <app-skeleton [lines]="4" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
      </p>
    } @else if (paths().length === 0) {
      <div class="empty-state">
        <h2>Nenhuma trilha publicada ainda</h2>
        <p>Quando uma trilha for publicada, ela aparece aqui com a sequência completa de cursos.</p>
        <a class="btn btn-primary" routerLink="/cursos">Explorar cursos</a>
      </div>
    } @else {
      <ul class="card-grid">
        @for (path of paths(); track path.id) {
          <li class="card card-hover path-card">
            <span class="badge badge-accent">{{ statusLabel(path.status) }}</span>
            <h2>
              <a [routerLink]="['/trilhas', path.id]">{{ path.title }}</a>
            </h2>
            @if (path.description) {
              <p>{{ path.description }}</p>
            }
            <p class="meta">Sequência guiada de cursos e projetos, no seu ritmo.</p>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .path-card {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.5rem;
    }

    .path-card h2 {
      margin: 0;
      font-size: 1.3rem;
    }

    .path-card h2 a {
      color: var(--color-text);
      text-decoration: none;
    }

    .path-card h2 a:hover {
      text-decoration: underline;
    }

    .path-card p {
      margin: 0;
      color: var(--color-text-muted);
    }

    .path-card .meta {
      margin-top: auto;
      padding-top: 0.5rem;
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
