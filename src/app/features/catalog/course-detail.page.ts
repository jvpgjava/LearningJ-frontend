import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionService } from '../../core/auth/session.service';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { CourseCoverComponent } from '../../shared/ui/course-card/course-cover.component';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { CatalogApiService } from '../education/data-access/catalog-api.service';
import type { ValidatedMaterial } from '../education/data-access/assessment.models';
import type { CourseDetail, Enrollment } from '../education/data-access/education.models';
import {
  ENROLLMENT_STATUS_LABELS,
  LESSON_KIND_LABELS,
  LEVEL_LABELS,
} from '../education/data-access/education.models';
import { LearningApiService } from '../education/data-access/learning-api.service';

@Component({
  selector: 'app-course-detail-page',
  imports: [RouterLink, SkeletonComponent, CourseCoverComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loading()) {
      <div class="detail-skeleton" aria-label="Carregando curso">
        <div class="skeleton-card">
          <div class="skeleton-block skeleton-cover"></div>
          <div class="skeleton-block skeleton-line"></div>
          <div class="skeleton-block skeleton-line short"></div>
        </div>
        <app-skeleton [lines]="6" />
      </div>
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <a class="btn btn-secondary" routerLink="/cursos">Voltar ao catálogo</a>
      </p>
    } @else if (course()) {
      <nav class="breadcrumb" aria-label="Você está aqui">
        <a routerLink="/cursos">Cursos</a>
        @if (course()?.categorySlug) {
          <span aria-hidden="true">›</span>
          <a routerLink="/cursos" [queryParams]="{ category: course()?.categorySlug }">
            Categoria: {{ categoryLabel() }}
          </a>
        }
        <span aria-hidden="true">›</span>
        <span aria-current="page">{{ course()?.title }}</span>
      </nav>

      <article class="detail-layout">
        <header class="course-hero">
          <h1>{{ course()?.title }}</h1>
          @if (course()?.description) {
            <p class="lead">{{ course()?.description }}</p>
          }
          <p class="meta-row">
            <span class="badge badge-accent">Gratuito</span>
            @if (course()?.level) {
              <span class="badge">{{ levelLabel(course()!.level!) }}</span>
            }
            @if (course()?.workloadHours !== null && course()?.workloadHours !== undefined) {
              <span class="badge">{{ course()?.workloadHours }}h de carga horária</span>
            }
            @if (moduleCount() > 0) {
              <span class="badge">
                {{ moduleCount() }} {{ moduleCount() === 1 ? 'módulo' : 'módulos' }} ·
                {{ lessonCount() }} {{ lessonCount() === 1 ? 'aula' : 'aulas' }}
              </span>
            }
          </p>
          @if ((course()?.tags ?? []).length > 0) {
            <p class="meta-row" aria-label="Tags do curso">
              @for (tag of course()?.tags ?? []; track tag.id) {
                <a class="badge tag-link" routerLink="/cursos" [queryParams]="{ tag: tag.slug }">
                  {{ tag.name }}
                </a>
              }
            </p>
          }
        </header>
        <div class="detail-main">
          @if ((course()?.objectives ?? []).length > 0) {
            <section class="panel" aria-labelledby="titulo-objetivos">
              <h2 id="titulo-objetivos">O que você vai aprender</h2>
              <ul class="objectives">
                @for (objective of course()?.objectives ?? []; track objective) {
                  <li>
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.4"
                      aria-hidden="true"
                    >
                      <path
                        d="m4.5 12.5 5 5 10-11"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                    </svg>
                    <span>{{ objective }}</span>
                  </li>
                }
              </ul>
            </section>
          }

          <section aria-labelledby="titulo-conteudo">
            <div class="section-head compact">
              <div>
                <h2 id="titulo-conteudo">Conteúdo do curso</h2>
                @if (moduleCount() > 0) {
                  <p>
                    {{ moduleCount() }} {{ moduleCount() === 1 ? 'módulo' : 'módulos' }} ·
                    {{ lessonCount() }} {{ lessonCount() === 1 ? 'aula' : 'aulas' }}
                    @if (course()?.workloadHours) {
                      · {{ course()?.workloadHours }}h de carga horária total
                    }
                  </p>
                }
              </div>
            </div>
            @if ((course()?.modules ?? []).length === 0) {
              <p>Este curso ainda não tem módulos publicados.</p>
            } @else {
              <div class="modules">
                @for (module of course()?.modules ?? []; track module.id; let first = $first) {
                  <details class="module" [open]="first">
                    <summary>
                      <span class="module-title">{{ module.title }}</span>
                      <span class="module-meta">
                        {{ module.lessons.length }}
                        {{ module.lessons.length === 1 ? 'aula' : 'aulas' }}
                      </span>
                    </summary>
                    <ol class="lessons">
                      @for (lesson of module.lessons; track lesson.id) {
                        <li>
                          <span class="lesson-kind">{{ lessonKindLabel(lesson.kind) }}</span>
                          <span class="lesson-title">{{ lesson.title }}</span>
                          @if (lesson.blocks.length > 0) {
                            <span class="meta">
                              {{ lesson.blocks.length }}
                              {{ lesson.blocks.length === 1 ? 'bloco' : 'blocos' }}
                            </span>
                          }
                        </li>
                      }
                    </ol>
                  </details>
                }
              </div>
            }
          </section>

          @if ((course()?.prerequisites ?? []).length > 0) {
            <section aria-labelledby="titulo-prerequisitos">
              <h2 id="titulo-prerequisitos">Pré-requisitos</h2>
              @if (prerequisiteLabels().length > 0) {
                <ul class="prerequisites">
                  @for (label of prerequisiteLabels(); track label) {
                    <li>{{ label }}</li>
                  }
                </ul>
              }
              @if (unresolvedPrerequisites() === 1) {
                <p class="meta">Recomendado concluir outro curso antes de começar este.</p>
              } @else if (unresolvedPrerequisites() > 1) {
                <p class="meta">
                  Recomendado concluir outros {{ unresolvedPrerequisites() }} cursos antes de
                  começar este.
                </p>
              }
            </section>
          }

          @if (enrollment()) {
            <section aria-labelledby="titulo-materiais">
              <h2 id="titulo-materiais">Materiais validados</h2>
              @if (materials().length === 0) {
                <p>Este curso ainda não tem materiais validados.</p>
              } @else {
                <ul class="materials">
                  @for (material of materials(); track material.id) {
                    <li>
                      <strong>{{ material.fileName }}</strong>
                      <span class="meta"
                        >{{ material.mimeType }} · {{ material.sizeBytes }} bytes</span
                      >
                    </li>
                  }
                </ul>
              }
            </section>
          }
        </div>

        <aside class="enroll-card" aria-labelledby="titulo-matricula">
          <app-course-cover
            [title]="course()!.title"
            [slug]="course()!.slug"
            [coverUrl]="course()!.coverUrl"
            badge="Gratuito"
          />
          <div class="enroll-body">
            <h2 id="titulo-matricula" class="visually-hidden">Matrícula</h2>
            <p class="price-row">
              <span class="price">Gratuito</span>
              <span class="meta">sem paywall, para sempre</span>
            </p>
            @if (!session.isAuthenticated()) {
              <p>Entre para se matricular neste curso gratuito.</p>
              <button type="button" class="btn btn-primary enroll-button" (click)="login()">
                Entrar para se matricular
              </button>
            } @else if (enrollmentLoading()) {
              <app-skeleton [lines]="2" />
            } @else if (enrollmentError()) {
              <p class="notice notice-error" role="alert">{{ enrollmentError() }}</p>
              <button
                type="button"
                class="btn btn-secondary enroll-button"
                (click)="loadEnrollment()"
              >
                Tentar novamente
              </button>
            } @else if (enrollment()) {
              <p>
                Você está matriculado neste curso ({{ enrollmentStatusLabel() }}).
                @if (enrollment()?.progressPercent !== undefined) {
                  Progresso: {{ enrollment()?.progressPercent }}%.
                }
              </p>
              <div
                class="progress-track"
                role="progressbar"
                aria-label="Progresso no curso"
                aria-valuemin="0"
                aria-valuemax="100"
                [attr.aria-valuenow]="enrollment()?.progressPercent ?? 0"
              >
                <div
                  class="progress-fill"
                  [style.width.%]="enrollment()?.progressPercent ?? 0"
                ></div>
              </div>
              @if (resumeLessonId()) {
                <a
                  class="btn btn-primary enroll-button"
                  [routerLink]="['/app/estudar', course()?.slug, resumeLessonId()]"
                >
                  Continuar estudando
                </a>
              } @else {
                <a class="btn btn-primary enroll-button" routerLink="/app/meus-cursos"
                  >Meus cursos</a
                >
              }
              <button
                type="button"
                class="btn btn-ghost enroll-button cancel"
                [disabled]="cancelling()"
                (click)="cancelEnrollment()"
              >
                {{ cancelling() ? 'Cancelando…' : 'Cancelar matrícula' }}
              </button>
            } @else {
              <button
                type="button"
                class="btn btn-primary enroll-button"
                [disabled]="enrolling()"
                (click)="enroll()"
              >
                {{ enrolling() ? 'Matriculando…' : 'Matricular-se gratuitamente' }}
              </button>
            }
            <h3 class="includes-title">Este curso inclui</h3>
            <ul class="includes">
              @if (course()?.workloadHours) {
                <li>{{ course()?.workloadHours }}h de carga horária</li>
              }
              @if (lessonCount() > 0) {
                <li>
                  {{ lessonCount() }} {{ lessonCount() === 1 ? 'aula' : 'aulas' }} em
                  {{ moduleCount() }} {{ moduleCount() === 1 ? 'módulo' : 'módulos' }}
                </li>
              }
              <li>Materiais do curso e anotações</li>
              <li>Avaliações com correção</li>
              <li>Tutor de IA com fontes citadas</li>
              <li>Certificado ao concluir</li>
              <li>Acesso pela web e pelo app</li>
            </ul>
          </div>
        </aside>
      </article>
    }
  `,
  styles: `
    .breadcrumb {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 1.25rem;
      color: var(--color-text-muted);
      font-size: 0.92rem;
    }
    .breadcrumb a {
      font-weight: 600;
      text-decoration: none;
    }
    .breadcrumb a:hover {
      text-decoration: underline;
    }
    .detail-layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 22.5rem;
      grid-template-areas:
        'hero aside'
        'main aside';
      column-gap: 2.5rem;
      align-items: start;
    }
    .course-hero {
      grid-area: hero;
    }
    .detail-main {
      grid-area: main;
      min-width: 0;
    }
    .enroll-card {
      grid-area: aside;
    }
    .course-hero {
      padding: clamp(1.5rem, 3.5vw, 2.5rem);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background:
        radial-gradient(26rem 14rem at 100% 0%, rgb(56 189 248 / 0.25), transparent 65%),
        var(--gradient-hero);
      box-shadow: var(--shadow-md);
    }
    .course-hero h1 {
      max-width: 24ch;
    }
    .meta-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin: 0 0 0.75rem;
    }
    .tag-link {
      text-decoration: none;
      min-height: 2rem;
    }
    .tag-link:hover {
      border-color: var(--color-primary);
      color: var(--color-primary-hover);
    }
    .panel {
      margin-top: 2rem;
      padding: 1.5rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
    }
    .panel h2 {
      margin-top: 0;
    }
    .objectives {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(17rem, 100%), 1fr));
      gap: 0.85rem 1.75rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .objectives li {
      display: flex;
      gap: 0.65rem;
      line-height: 1.5;
    }
    .objectives svg {
      flex-shrink: 0;
      width: 1.25rem;
      height: 1.25rem;
      margin-top: 0.15rem;
      color: var(--color-primary);
    }
    .section-head.compact {
      margin-top: 2.25rem;
    }
    .modules {
      overflow: hidden;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
    }
    .module + .module {
      border-top: 1px solid var(--color-border);
    }
    .module summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      min-height: 3.5rem;
      padding: 0.85rem 1.25rem;
      background: var(--color-surface-raised);
      cursor: pointer;
      list-style: none;
    }
    .module summary::-webkit-details-marker {
      display: none;
    }
    .module summary::after {
      content: '▾';
      color: var(--color-primary);
      font-weight: 800;
      transition: transform var(--motion-duration) var(--motion-easing);
    }
    .module[open] summary::after {
      transform: rotate(180deg);
    }
    .module-title {
      font-weight: 750;
    }
    .module-meta {
      margin-left: auto;
      color: var(--color-text-muted);
      font-size: 0.88rem;
      white-space: nowrap;
    }
    .lessons {
      margin: 0;
      padding: 0.5rem 1.25rem 1rem;
      list-style: none;
    }
    .lessons li {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      min-height: 2.75rem;
      padding: 0.35rem 0;
      border-bottom: 1px solid var(--color-border);
    }
    .lessons li:last-child {
      border-bottom: none;
    }
    .lesson-kind {
      flex-shrink: 0;
      min-width: 4.2rem;
      padding: 0.12rem 0.5rem;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-pill);
      color: var(--color-primary);
      font-size: 0.76rem;
      font-weight: 700;
      text-align: center;
    }
    .lesson-title {
      flex: 1;
    }
    .prerequisites,
    .materials {
      display: grid;
      gap: 0.6rem;
      margin: 0;
      padding-left: 1.3rem;
    }
    .materials li strong {
      display: block;
    }
    .enroll-card {
      position: sticky;
      top: calc(var(--header-height) + 1.25rem);
      overflow: hidden;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface-raised);
      box-shadow: var(--shadow-lg);
    }
    .enroll-body {
      padding: 1.35rem 1.4rem 1.5rem;
    }
    .price-row {
      display: flex;
      align-items: baseline;
      gap: 0.6rem;
      margin-bottom: 1rem;
    }
    .price {
      font-size: 1.9rem;
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    .enroll-button {
      width: 100%;
      min-height: 3.1rem;
      margin-top: 0.75rem;
      font-size: 1.02rem;
    }
    .enroll-button.cancel {
      color: var(--color-danger);
    }
    .progress-track {
      margin: 0.75rem 0 0.25rem;
    }
    .includes-title {
      margin: 1.5rem 0 0.7rem;
      font-size: 1rem;
    }
    .includes {
      display: grid;
      gap: 0.45rem;
      margin: 0;
      padding: 0;
      list-style: none;
      color: var(--color-text-muted);
      font-size: 0.94rem;
    }
    .includes li::before {
      content: '✓ ';
      color: var(--color-primary);
      font-weight: 800;
    }
    .detail-skeleton {
      display: grid;
      gap: 1.5rem;
      max-width: 44rem;
    }
    .skeleton-cover {
      aspect-ratio: 16 / 9;
    }
    .skeleton-line {
      height: 1.1rem;
      margin: 1rem 1.25rem 0;
      border-radius: var(--radius-sm);
    }
    .skeleton-line.short {
      width: 55%;
      margin-bottom: 1.25rem;
    }
    @media (max-width: 980px) {
      .detail-layout {
        grid-template-columns: 1fr;
        grid-template-areas:
          'hero'
          'aside'
          'main';
        gap: 1.75rem;
      }
      .enroll-card {
        position: static;
      }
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

  moduleCount(): number {
    return this.course()?.modules.length ?? 0;
  }

  lessonCount(): number {
    return (this.course()?.modules ?? []).reduce(
      (total, module) => total + module.lessons.length,
      0,
    );
  }

  enrollmentStatusLabel(): string {
    const status = this.enrollment()?.status;
    return status ? ENROLLMENT_STATUS_LABELS[status] : '';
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
