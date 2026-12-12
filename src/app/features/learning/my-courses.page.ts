import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import type { Enrollment } from '../education/data-access/education.models';
import { ENROLLMENT_STATUS_LABELS } from '../education/data-access/education.models';
import { LearningApiService } from '../education/data-access/learning-api.service';
import { formatDateTimePtBr } from '../../shared/format-date';

@Component({
  selector: 'app-my-courses-page',
  imports: [RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Meus cursos</h1>

    @if (loading()) {
      <app-skeleton [lines]="4" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="loadEnrollments()">
          Tentar novamente
        </button>
      </p>
    } @else if (enrollments().length === 0) {
      <p>Você ainda não está matriculado em nenhum curso.</p>
      <p>
        <a class="btn btn-primary" routerLink="/cursos">Explorar o catálogo</a>
      </p>
    } @else {
      <ul class="enrollment-list">
        @for (enrollment of enrollments(); track enrollment.courseId) {
          <li>
            <article>
              <h2>{{ enrollment.courseTitle }}</h2>
              <p class="meta">
                {{ statusLabel(enrollment.status) }} · Progresso: {{ enrollment.progressPercent }}%
              </p>
              @if (enrollment.completedAt) {
                <p class="meta">Concluído em {{ formatDateTime(enrollment.completedAt) }}</p>
              }
              <p>
                @if (enrollment.status !== 'CANCELLED') {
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
                    <a class="btn btn-primary" [routerLink]="['/cursos', enrollment.courseSlug]">
                      Começar curso
                    </a>
                  }
                  <button
                    type="button"
                    class="btn btn-danger"
                    [disabled]="cancellingCourseId() === enrollment.courseId"
                    (click)="cancelEnrollment(enrollment.courseId)"
                  >
                    Cancelar matrícula
                  </button>
                }
              </p>
            </article>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .enrollment-list {
      list-style: none;
      margin: 1rem 0;
      padding: 0;
      display: grid;
      gap: 1rem;
    }

    .enrollment-list article {
      padding: 1rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface-raised);
    }

    .enrollment-list h2 {
      margin: 0 0 0.5rem;
      font-size: 1.125rem;
    }

    .meta {
      color: var(--color-text-muted);
      font-size: 0.875rem;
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

    .btn + .btn {
      margin-left: 0.5rem;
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
