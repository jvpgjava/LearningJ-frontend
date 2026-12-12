import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { IdentityApiService } from '../../core/auth/identity-api.service';
import { problemMessage } from '../../core/http/problem-details';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { CreatorApiService } from '../education/data-access/creator-api.service';
import type { CourseSummary, DashboardResponse } from '../education/data-access/education.models';
import { STATUS_LABELS } from '../education/data-access/education.models';

@Component({
  selector: 'app-creator-dashboard-page',
  imports: [RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Creator Studio</h1>
    <p>
      <a class="btn btn-primary" routerLink="/creator/cursos">Meus cursos</a>
      <a class="btn btn-secondary" routerLink="/creator/trilhas">Minhas trilhas</a>
    </p>

    @if (loading()) {
      <app-skeleton [lines]="4" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="loadDashboard()">
          Tentar novamente
        </button>
      </p>
    } @else if (dashboard()) {
      <section aria-labelledby="titulo-resumo">
        <h2 id="titulo-resumo">Resumo</h2>
        <dl class="stats">
          <div>
            <dt>Rascunhos</dt>
            <dd>{{ dashboard()?.draft }}</dd>
          </div>
          <div>
            <dt>Em revisão</dt>
            <dd>{{ dashboard()?.inReview }}</dd>
          </div>
          <div>
            <dt>Aprovados</dt>
            <dd>{{ dashboard()?.approved }}</dd>
          </div>
          <div>
            <dt>Publicados</dt>
            <dd>{{ dashboard()?.published }}</dd>
          </div>
          <div>
            <dt>Arquivados</dt>
            <dd>{{ dashboard()?.archived }}</dd>
          </div>
          <div>
            <dt>Revisões pendentes</dt>
            <dd>{{ dashboard()?.pendingReviews }}</dd>
          </div>
          <div>
            <dt>Matrículas</dt>
            <dd>{{ dashboard()?.totalEnrollments }}</dd>
          </div>
          <div>
            <dt>Conclusões</dt>
            <dd>{{ dashboard()?.totalCompletions }}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="titulo-recentes">
        <h2 id="titulo-recentes">Cursos recentes</h2>
        @if ((dashboard()?.recentCourses ?? []).length === 0) {
          <p>Você ainda não tem cursos. Comece criando um em “Meus cursos”.</p>
        } @else {
          <ul>
            @for (course of dashboard()?.recentCourses ?? []; track course.id) {
              <li>
                <a [routerLink]="['/creator/cursos', course.id]">{{ course.title }}</a>
                — {{ statusLabel(course.status) }}
              </li>
            }
          </ul>
        }
      </section>
    }

    @if (canReview()) {
      <section aria-labelledby="titulo-fila">
        <h2 id="titulo-fila">Fila de revisão</h2>
        @if (loadingQueue()) {
          <app-skeleton [lines]="3" />
        } @else if (queueError()) {
          <p class="notice notice-error" role="alert">{{ queueError() }}</p>
          <p>
            <button type="button" class="btn btn-secondary" (click)="loadQueue()">
              Tentar novamente
            </button>
          </p>
        } @else if (queue().length === 0) {
          <p>Nenhum curso aguardando revisão.</p>
        } @else {
          <ul>
            @for (course of queue(); track course.id) {
              <li>
                <a [routerLink]="['/creator/cursos', course.id]">{{ course.title }}</a>
              </li>
            }
          </ul>
        }
      </section>
    }
  `,
  styles: `
    section {
      margin-top: 2rem;
    }

    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
      gap: 1rem;
    }

    .stats div {
      padding: 0.75rem 1rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface-raised);
    }

    .stats dt {
      font-weight: 600;
      color: var(--color-text-muted);
    }

    .stats dd {
      margin: 0;
      font-size: 1.5rem;
      font-weight: 700;
    }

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
export class CreatorDashboardPageComponent implements OnInit {
  private readonly creator = inject(CreatorApiService);
  private readonly identity = inject(IdentityApiService);

  readonly dashboard = signal<DashboardResponse | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly queue = signal<readonly CourseSummary[]>([]);
  readonly loadingQueue = signal(false);
  readonly queueError = signal<string | null>(null);

  ngOnInit(): void {
    this.loadDashboard();
    if (this.canReview()) {
      this.loadQueue();
    }
  }

  canReview(): boolean {
    return this.identity.hasPermission('creator:review');
  }

  statusLabel(status: CourseSummary['status']): string {
    return STATUS_LABELS[status];
  }

  async loadDashboard(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.dashboard.set(await firstValueFrom(this.creator.getDashboard()));
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async loadQueue(): Promise<void> {
    this.loadingQueue.set(true);
    this.queueError.set(null);
    try {
      this.queue.set(await firstValueFrom(this.creator.listReviewQueue()));
    } catch (error) {
      this.queueError.set(problemMessage(error));
    } finally {
      this.loadingQueue.set(false);
    }
  }
}
