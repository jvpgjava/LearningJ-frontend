import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { CourseCoverComponent } from '../../shared/ui/course-card/course-cover.component';
import type { Enrollment } from '../education/data-access/education.models';
import { ENROLLMENT_STATUS_LABELS } from '../education/data-access/education.models';
import { LearningApiService } from '../education/data-access/learning-api.service';
import { formatDateTimePtBr } from '../../shared/format-date';

@Component({
  selector: 'app-my-courses-page',
  imports: [RouterLink, CourseCoverComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-head">
      <p class="eyebrow">Sua aprendizagem</p>
      <h1>Meus cursos</h1>
      <p class="lead">Retome de onde parou e acompanhe seu progresso em cada curso.</p>
    </div>

    @if (loading()) {
      <div class="enrollment-grid" aria-label="Carregando seus cursos">
        @for (item of [1, 2, 3]; track item) {
          <div class="skeleton-card">
            <div class="skeleton-block skeleton-cover"></div>
            <div class="skeleton-block skeleton-line"></div>
            <div class="skeleton-block skeleton-line short"></div>
          </div>
        }
      </div>
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="loadEnrollments()">
          Tentar novamente
        </button>
      </p>
    } @else if (enrollments().length === 0) {
      <div class="empty-state">
        <h2>Sua jornada começa com o primeiro curso</h2>
        <p>
          Você ainda não está matriculado em nenhum curso. Explore o catálogo gratuito e escolha por
          onde começar.
        </p>
        <a class="btn btn-primary" routerLink="/cursos">Explorar o catálogo</a>
      </div>
    } @else {
      <ul class="chip-row filters" aria-label="Filtrar meus cursos">
        <li>
          <button
            type="button"
            class="chip"
            [attr.aria-current]="filter() === 'ALL'"
            (click)="filter.set('ALL')"
          >
            Todos ({{ enrollments().length }})
          </button>
        </li>
        <li>
          <button
            type="button"
            class="chip"
            [attr.aria-current]="filter() === 'ACTIVE'"
            (click)="filter.set('ACTIVE')"
          >
            Em andamento ({{ countByStatus('ACTIVE') }})
          </button>
        </li>
        <li>
          <button
            type="button"
            class="chip"
            [attr.aria-current]="filter() === 'COMPLETED'"
            (click)="filter.set('COMPLETED')"
          >
            Concluídos ({{ countByStatus('COMPLETED') }})
          </button>
        </li>
      </ul>

      @if (visibleEnrollments().length === 0) {
        <div class="empty-state">
          <h2>Nada por aqui neste filtro</h2>
          <p>Nenhum curso com esse status por enquanto.</p>
        </div>
      } @else {
        <ul class="enrollment-grid">
          @for (enrollment of visibleEnrollments(); track enrollment.courseId) {
            <li>
              <article class="enrollment-card">
                <app-course-cover
                  [title]="enrollment.courseTitle"
                  [slug]="enrollment.courseSlug"
                  [badge]="statusLabel(enrollment.status)"
                />
                <div class="body">
                  <h2>
                    <a [routerLink]="['/cursos', enrollment.courseSlug]">{{
                      enrollment.courseTitle
                    }}</a>
                  </h2>
                  <p class="meta">
                    {{ statusLabel(enrollment.status) }} · Progresso:
                    {{ enrollment.progressPercent }}%
                  </p>
                  <div
                    class="progress-track"
                    role="progressbar"
                    [attr.aria-label]="'Progresso em ' + enrollment.courseTitle"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    [attr.aria-valuenow]="enrollment.progressPercent"
                  >
                    <div class="progress-fill" [style.width.%]="enrollment.progressPercent"></div>
                  </div>
                  @if (enrollment.completedAt) {
                    <p class="meta">Concluído em {{ formatDateTime(enrollment.completedAt) }}</p>
                  }
                  @if (enrollment.status !== 'CANCELLED') {
                    <div class="actions">
                      @if (enrollment.lastLessonId) {
                        <a
                          class="btn btn-primary"
                          [routerLink]="[
                            '/app/estudar',
                            enrollment.courseSlug,
                            enrollment.lastLessonId,
                          ]"
                        >
                          {{ enrollment.status === 'COMPLETED' ? 'Revisar curso' : 'Continuar' }}
                        </a>
                      } @else {
                        <a
                          class="btn btn-primary"
                          [routerLink]="['/cursos', enrollment.courseSlug]"
                        >
                          Começar curso
                        </a>
                      }
                      <button
                        type="button"
                        class="btn btn-ghost cancel"
                        [disabled]="cancellingCourseId() === enrollment.courseId"
                        (click)="cancelEnrollment(enrollment.courseId)"
                      >
                        Cancelar matrícula
                      </button>
                    </div>
                  }
                </div>
              </article>
            </li>
          }
        </ul>
      }
    }
  `,
  styles: `
    .filters {
      margin-bottom: 1.5rem;
    }
    button.chip {
      font: inherit;
    }
    .enrollment-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(19rem, 100%), 1fr));
      gap: 1.1rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .enrollment-card {
      display: flex;
      flex-direction: column;
      height: 100%;
      overflow: hidden;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface-raised);
      transition:
        transform var(--motion-duration) var(--motion-easing),
        box-shadow var(--motion-duration) var(--motion-easing),
        border-color var(--motion-duration) var(--motion-easing);
    }
    .enrollment-card:hover {
      transform: translateY(-3px);
      border-color: var(--color-border-strong);
      box-shadow: var(--shadow-lg);
    }
    .body {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 0.55rem;
      padding: 1rem 1.1rem 1.15rem;
    }
    .body h2 {
      margin: 0;
      font-size: 1.12rem;
      line-height: 1.35;
    }
    .body h2 a {
      color: var(--color-text);
      text-decoration: none;
    }
    .body h2 a:hover {
      color: var(--color-primary-hover);
    }
    .meta {
      margin: 0;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
      margin-top: auto;
      padding-top: 0.6rem;
    }
    .actions .btn-primary {
      flex: 1;
    }
    .cancel {
      color: var(--color-danger);
    }
    .skeleton-cover {
      aspect-ratio: 16 / 9;
    }
    .skeleton-line {
      height: 1rem;
      margin: 0.9rem 1rem 0;
      border-radius: var(--radius-sm);
    }
    .skeleton-line.short {
      width: 55%;
      margin-bottom: 1.1rem;
    }
  `,
})
export class MyCoursesPageComponent implements OnInit {
  protected readonly formatDateTime = formatDateTimePtBr;
  private readonly learning = inject(LearningApiService);
  private readonly toast = inject(ToastService);

  readonly enrollments = signal<readonly Enrollment[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly cancellingCourseId = signal<string | null>(null);
  readonly filter = signal<'ALL' | Enrollment['status']>('ALL');

  readonly visibleEnrollments = computed(() =>
    this.filter() === 'ALL'
      ? this.enrollments()
      : this.enrollments().filter((item) => item.status === this.filter()),
  );

  countByStatus(status: Enrollment['status']): number {
    return this.enrollments().filter((item) => item.status === status).length;
  }

  ngOnInit(): void {
    this.loadEnrollments();
  }

  statusLabel(status: Enrollment['status']): string {
    return ENROLLMENT_STATUS_LABELS[status];
  }

  async loadEnrollments(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.enrollments.set(await firstValueFrom(this.learning.listMyEnrollments()));
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async cancelEnrollment(courseId: string): Promise<void> {
    this.cancellingCourseId.set(courseId);
    try {
      await firstValueFrom(this.learning.cancelEnrollment(courseId));
      this.enrollments.update((items) => items.filter((item) => item.courseId !== courseId));
      this.toast.success('Matrícula cancelada.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.cancellingCourseId.set(null);
    }
  }
}
