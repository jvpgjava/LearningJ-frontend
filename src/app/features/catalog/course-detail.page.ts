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
        <header class="course-hero">
          <h1>{{ course()?.title }}</h1>
          @if (course()?.coverUrl) {
            <p>
              <img [src]="course()?.coverUrl" [alt]="'Capa do curso ' + (course()?.title ?? '')" />
            </p>
          }
          @if (course()?.description) {
            <p>{{ course()?.description }}</p>
          }
          <p class="meta-row">
            @if (course()?.level) {
              <span class="badge badge-accent">{{ levelLabel(course()!.level!) }}</span>
            }
            @if (course()?.workloadHours !== null && course()?.workloadHours !== undefined) {
              <span class="badge">{{ course()?.workloadHours }}h de carga horária</span>
            }
            @if (course()?.categorySlug) {
              <span class="badge">Categoria: {{ categoryLabel() }}</span>
            }
          </p>
          @if ((course()?.tags ?? []).length > 0) {
            <p class="meta-row" aria-label="Tags do curso">
              @for (tag of course()?.tags ?? []; track tag.id) {
                <span class="badge">{{ tag.name }}</span>
              }
            </p>
          }
        </header>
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
          <section aria-labelledby="titulo-prerequisitos">
            <h2 id="titulo-prerequisitos">Pré-requisitos</h2>
            @if (prerequisiteLabels().length > 0) {
              <ul>
                @for (label of prerequisiteLabels(); track label) {
                  <li>{{ label }}</li>
                }
              </ul>
            }
            @if (unresolvedPrerequisites() === 1) {
              <p class="meta">Recomendado concluir outro curso antes de começar este.</p>
            } @else if (unresolvedPrerequisites() > 1) {
              <p class="meta">
                Recomendado concluir outros {{ unresolvedPrerequisites() }} cursos antes de começar
                este.
              </p>
            }
          </section>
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
            <ol class="modules">
              @for (module of course()?.modules ?? []; track module.id) {
                <li class="card module-card">
                  <strong>{{ module.title }}</strong>
                  <ol class="lessons">
                    @for (lesson of module.lessons; track lesson.id) {
                      <li>
                        {{ lesson.title }} ({{ lessonKindLabel(lesson.kind) }})
                        @if (lesson.blocks.length > 0) {
                          — {{ lesson.blocks.length }}
                          {{ lesson.blocks.length === 1 ? 'bloco' : 'blocos' }}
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
    .course-hero {
      padding: clamp(1.5rem, 4vw, 2.5rem);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background: var(--gradient-hero);
      box-shadow: var(--shadow-lg);
    }

    .course-hero img {
      max-width: 100%;
      border-radius: var(--radius-md);
    }

    .meta {
      color: var(--color-text-muted);
    }

    .meta-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-bottom: 0.75rem;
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

    .modules {
      display: grid;
      gap: 1rem;
      margin: 0;
      padding: 0;
      list-style: none;
      counter-reset: module;
    }

    .module-card > strong {
      display: block;
      margin-bottom: 0.5rem;
      font-size: 1.1rem;
      color: var(--color-primary);
    }

    .lessons {
      margin: 0;
      padding-left: 1.4rem;
      display: grid;
      gap: 0.35rem;
      color: var(--color-text-muted);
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
  readonly categoryName = signal<string | null>(null);
  readonly prerequisiteLabels = signal<readonly string[]>([]);
  readonly unresolvedPrerequisites = signal(0);
  readonly enrolling = signal(false);
  readonly cancelling = signal(false);

  ngOnInit(): void {
    this.loadCourse();
  }

  levelLabel(level: CourseDetail['level']): string {
    return level ? LEVEL_LABELS[level] : '';
  }

  categoryLabel(): string {
    const slug = this.course()?.categorySlug;
    if (!slug) {
      return '';
    }
    return this.categoryName() ?? humanizeSlug(slug);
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
      void this.resolveCategory(course);
      void this.resolvePrerequisites(course);
      if (this.session.isAuthenticated()) {
        await this.loadEnrollment();
      }
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  private async resolveCategory(course: CourseDetail): Promise<void> {
    if (!course.categorySlug) {
      return;
    }
    try {
      const categories = await firstValueFrom(this.catalog.listCategories());
      this.categoryName.set(
        categories.find((category) => category.slug === course.categorySlug)?.name ?? null,
      );
    } catch {
      this.categoryName.set(null);
    }
  }

  private async resolvePrerequisites(course: CourseDetail): Promise<void> {
    const human = course.prerequisites.filter((entry) => !looksLikeId(entry));
    const ids = course.prerequisites.filter((entry) => looksLikeId(entry));
    this.prerequisiteLabels.set(human);
    this.unresolvedPrerequisites.set(ids.length);
    if (ids.length === 0) {
      return;
    }
    try {
      const page = await firstValueFrom(this.catalog.listCourses({ size: 100 }));
      const titles = new Map(page.items.map((item) => [item.id, item.title]));
      const resolved = ids
        .map((id) => titles.get(id))
        .filter((title): title is string => Boolean(title));
      this.prerequisiteLabels.set([...human, ...resolved]);
      this.unresolvedPrerequisites.set(ids.length - resolved.length);
    } catch {
      this.unresolvedPrerequisites.set(ids.length);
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

function humanizeSlug(slug: string): string {
  const text = slug.replace(/[-_]+/g, ' ').trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : slug;
}

function looksLikeId(entry: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entry.trim());
}
