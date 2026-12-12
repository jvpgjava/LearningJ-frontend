import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionService } from '../../core/auth/session.service';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { CatalogApiService } from '../education/data-access/catalog-api.service';
import type { ValidatedMaterial } from '../education/data-access/assessment.models';
import type { CourseDetail, Enrollment } from '../education/data-access/education.models';
import { LESSON_KIND_LABELS, LEVEL_LABELS } from '../education/data-access/education.models';
import { LearningApiService } from '../education/data-access/learning-api.service';

@Component({
  selector: 'app-course-detail-page',
  imports: [RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loading()) {
      <app-skeleton [lines]="6" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <a class="btn btn-secondary" routerLink="/cursos">Voltar ao catálogo</a>
      </p>
    } @else if (course()) {
      <article>
        <h1>{{ course()?.title }}</h1>
        @if (course()?.coverUrl) {
          <p>
            <img [src]="course()?.coverUrl" [alt]="'Capa do curso ' + (course()?.title ?? '')" />
          </p>
        }
        @if (course()?.description) {
          <p>{{ course()?.description }}</p>
        }
        <p class="meta">
          @if (course()?.level) {
            {{ levelLabel(course()!.level!) }}
          }
          @if (course()?.workloadHours !== null) {
            · {{ course()?.workloadHours }}h
          }
          @if (course()?.categorySlug) {
            · Categoria: {{ course()?.categorySlug }}
          }
        </p>
        @if ((course()?.tags ?? []).length > 0) {
          <p class="meta">
            Tags:
            @for (tag of course()?.tags ?? []; track tag.id) {
              <span>{{ tag.name }}</span>
            }
          </p>
        }
        @if ((course()?.objectives ?? []).length > 0) {
          <section aria-labelledby="titulo-objetivos">
            <h2 id="titulo-objetivos">Objetivos</h2>
            <ul>
              @for (objective of course()?.objectives ?? []; track objective) {
                <li>{{ objective }}</li>
              }
            </ul>
          </section>
        }
        @if ((course()?.prerequisites ?? []).length > 0) {
          <p class="meta">Pré-requisitos: {{ (course()?.prerequisites ?? []).length }} curso(s).</p>
        }

        <section aria-labelledby="titulo-matricula">
          <h2 id="titulo-matricula">Matrícula</h2>
          @if (!session.isAuthenticated()) {
            <p>Entre para se matricular neste curso gratuito.</p>
            <p>
              <button type="button" class="btn btn-primary" (click)="login()">
                Entrar para se matricular
              </button>
            </p>
          } @else if (enrollmentLoading()) {
            <app-skeleton [lines]="2" />
          } @else if (enrollmentError()) {
            <p class="notice notice-error" role="alert">{{ enrollmentError() }}</p>
            <p>
              <button type="button" class="btn btn-secondary" (click)="loadEnrollment()">
                Tentar novamente
              </button>
            </p>
          } @else if (enrollment()) {
            <p>
              Você está matriculado neste curso ({{ enrollment()?.status }}).
              @if (enrollment()?.progressPercent !== undefined) {
                Progresso: {{ enrollment()?.progressPercent }}%.
              }
            </p>
            <p>
              @if (resumeLessonId()) {
                <a
                  class="btn btn-primary"
                  [routerLink]="['/app/estudar', course()?.slug, resumeLessonId()]"
                >
                  Continuar estudando
                </a>
              } @else {
                <a class="btn btn-primary" routerLink="/app/meus-cursos">Meus cursos</a>
              }
              <button
                type="button"
                class="btn btn-danger"
                [disabled]="cancelling()"
                (click)="cancelEnrollment()"
              >
                {{ cancelling() ? 'Cancelando…' : 'Cancelar matrícula' }}
              </button>
            </p>
          } @else {
            <p>
              <button
                type="button"
                class="btn btn-primary"
                [disabled]="enrolling()"
                (click)="enroll()"
              >
                {{ enrolling() ? 'Matriculando…' : 'Matricular-se gratuitamente' }}
              </button>
            </p>
          }
        </section>

        <section aria-labelledby="titulo-conteudo">
          <h2 id="titulo-conteudo">Conteúdo</h2>
          @if ((course()?.modules ?? []).length === 0) {
            <p>Este curso ainda não tem módulos publicados.</p>
          } @else {
            <ol>
              @for (module of course()?.modules ?? []; track module.id) {
                <li>
                  <strong>{{ module.title }}</strong>
                  <ol>
                    @for (lesson of module.lessons; track lesson.id) {
                      <li>
                        {{ lesson.title }} ({{ lessonKindLabel(lesson.kind) }})
                        @if (lesson.blocks.length > 0) {
                          — {{ lesson.blocks.length }} bloco(s)
                        }
                      </li>
                    }
                  </ol>
                </li>
              }
            </ol>
          }
        </section>

        @if (enrollment()) {
          <section aria-labelledby="titulo-materiais">
            <h2 id="titulo-materiais">Materiais validados</h2>
            @if (materials().length === 0) {
              <p>Este curso ainda não tem materiais validados.</p>
            } @else {
              <ul>
                @for (material of materials(); track material.id) {
                  <li>
                    {{ material.fileName }} ({{ material.mimeType }},
                    {{ material.sizeBytes }} bytes)
                  </li>
                }
              </ul>
            }
          </section>
        }
      </article>
    }
  `,
  styles: `
    img {
      max-width: 100%;
      border-radius: var(--radius-md);
    }

    .meta {
      color: var(--color-text-muted);
    }

    .meta span + span::before {
      content: ', ';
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

    section {
      margin-top: 2rem;
    }

    .btn + .btn {
      margin-left: 0.5rem;
    }
  `,
})
export class CourseDetailPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly catalog = inject(CatalogApiService);
  private readonly learning = inject(LearningApiService);
  private readonly toast = inject(ToastService);
  readonly session = inject(SessionService);

  readonly course = signal<CourseDetail | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly enrollment = signal<Enrollment | null>(null);
  readonly materials = signal<readonly ValidatedMaterial[]>([]);
  readonly enrollmentLoading = signal(false);
  readonly enrollmentError = signal<string | null>(null);
  readonly enrolling = signal(false);
  readonly cancelling = signal(false);

  ngOnInit(): void {
    this.loadCourse();
  }

  levelLabel(level: CourseDetail['level']): string {
    return level ? LEVEL_LABELS[level] : '';
  }

  lessonKindLabel(kind: string): string {
    return LESSON_KIND_LABELS[kind as keyof typeof LESSON_KIND_LABELS] ?? kind;
  }

  /** Aula para retomar: a última estudada, ou a primeira do curso. */
  resumeLessonId(): string | null {
    const last = this.enrollment()?.lastLessonId;
    if (last) {
      return last;
    }
    for (const module of this.course()?.modules ?? []) {
      const first = module.lessons[0];
      if (first) {
        return first.id;
      }
    }
    return null;
  }

  login(): void {
    this.session.login(`/cursos/${this.route.snapshot.paramMap.get('slug') ?? ''}`);
  }

  async loadCourse(): Promise<void> {
    const slug = this.route.snapshot.paramMap.get('slug');
    if (!slug) {
      this.error.set('Curso não encontrado.');
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    try {
      const course = await firstValueFrom(this.catalog.getCourse(slug));
      this.course.set(course);
      if (this.session.isAuthenticated()) {
        await this.loadEnrollment();
      }
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async loadEnrollment(): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    this.enrollmentLoading.set(true);
    this.enrollmentError.set(null);
    try {
      const enrollments = await firstValueFrom(this.learning.listMyEnrollments());
      this.enrollment.set(enrollments.find((item) => item.courseId === course.id) ?? null);
    } catch (error) {
      this.enrollmentError.set(problemMessage(error));
    } finally {
      this.enrollmentLoading.set(false);
    }
    if (this.enrollment() !== null) {
      try {
        this.materials.set(await firstValueFrom(this.learning.listCourseMaterials(course.id)));
      } catch {
        this.materials.set([]);
      }
    }
  }

  async enroll(): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    this.enrolling.set(true);
    try {
      const enrollment = await firstValueFrom(this.learning.enroll(course.id));
      this.enrollment.set(enrollment);
      this.toast.success('Matrícula realizada. Bons estudos!');
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.enrolling.set(false);
    }
  }

  async cancelEnrollment(): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    this.cancelling.set(true);
    try {
      await firstValueFrom(this.learning.cancelEnrollment(course.id));
      this.enrollment.set(null);
      this.toast.success('Matrícula cancelada.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.cancelling.set(false);
    }
  }
}
