import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { CatalogApiService } from '../education/data-access/catalog-api.service';
import type {
  CatalogSort,
  Category,
  CourseLevel,
  CourseSummary,
  Tag,
} from '../education/data-access/education.models';
import { LEVEL_LABELS } from '../education/data-access/education.models';

const PAGE_SIZE = 20;

@Component({
  selector: 'app-catalog-page',
  imports: [FormsModule, RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Cursos</h1>
    <p>Catálogo público da LearningJ: só cursos publicados aparecem aqui.</p>

    <form (submit)="onSearch($event)" novalidate aria-label="Buscar cursos">
      <div class="filters">
        <label>
          Buscar
          <input
            class="field-input"
            type="search"
            name="query"
            [(ngModel)]="query"
            placeholder="Título ou descrição"
            autocomplete="off"
          />
        </label>
        <label>
          Categoria
          <select class="field-select" name="category" [(ngModel)]="category">
            <option value="">Todas</option>
            @for (item of categories(); track item.id) {
              <option [value]="item.slug">{{ item.name }}</option>
            }
          </select>
        </label>
        <label>
          Tag
          <select class="field-select" name="tag" [(ngModel)]="tag">
            <option value="">Todas</option>
            @for (item of tags(); track item.id) {
              <option [value]="item.slug">{{ item.name }}</option>
            }
          </select>
        </label>
        <label>
          Nível
          <select class="field-select" name="level" [(ngModel)]="level">
            <option value="">Todos</option>
            <option value="BEGINNER">Iniciante</option>
            <option value="INTERMEDIATE">Intermediário</option>
            <option value="ADVANCED">Avançado</option>
            <option value="ALL">Todos os níveis</option>
          </select>
        </label>
        <label>
          Ordenar por
          <select class="field-select" name="sort" [(ngModel)]="sort">
            <option value="createdAt">Mais recentes</option>
            <option value="title">Título</option>
            <option value="workloadHours">Carga horária</option>
          </select>
        </label>
        <button type="submit" class="btn btn-primary">Buscar</button>
      </div>
    </form>

    @if (loading()) {
      <app-skeleton [lines]="5" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="loadCourses()">
          Tentar novamente
        </button>
      </p>
    } @else if (courses().length === 0) {
      <p>Nenhum curso publicado encontrado com esses filtros.</p>
    } @else {
      <p class="meta">
        {{ total() }} {{ total() === 1 ? 'curso publicado' : 'cursos publicados' }}.
      </p>
      <ul class="card-grid course-list">
        @for (course of courses(); track course.id) {
          <li>
            <article class="card course-card">
              <h2>
                <a [routerLink]="['/cursos', course.slug]">{{ course.title }}</a>
              </h2>
              @if (course.description) {
                <p>{{ course.description }}</p>
              }
              <p class="meta">
                @if (course.level) {
                  {{ levelLabel(course.level) }}
                }
                @if (course.workloadHours !== null) {
                  · {{ course.workloadHours }}h
                }
              </p>
            </article>
          </li>
        }
      </ul>
      <nav class="pagination" aria-label="Paginação do catálogo">
        <button
          type="button"
          class="btn btn-secondary"
          [disabled]="page() === 0"
          (click)="changePage(page() - 1)"
        >
          Anterior
        </button>
        <span>Página {{ page() + 1 }}</span>
        <button
          type="button"
          class="btn btn-secondary"
          [disabled]="(page() + 1) * pageSize >= total()"
          (click)="changePage(page() + 1)"
        >
          Próxima
        </button>
      </nav>
    }
  `,
  styles: `
    .filters {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(11rem, 100%), 1fr));
      align-items: end;
      gap: 0.85rem;
      margin: 1.25rem 0;
      padding: 1.1rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background: var(--color-surface-raised);
      box-shadow: var(--shadow-md);
    }

    .filters label {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      font-weight: 600;
    }

    .filters .btn {
      min-height: 2.75rem;
    }

    .course-list {
      margin: 1rem 0 1.5rem;
    }

    .course-card {
      height: 100%;
      display: flex;
      flex-direction: column;
    }

    .course-card h2 {
      margin: 0 0 0.5rem;
      font-size: 1.25rem;
    }

    .course-card h2 a {
      text-decoration: none;
    }

    .course-card h2 a:hover {
      text-decoration: underline;
    }

    .course-card p {
      color: var(--color-text-muted);
    }

    .course-card .meta {
      margin-top: auto;
      margin-bottom: 0;
      padding-top: 0.75rem;
    }

    .pagination {
      display: flex;
      align-items: center;
      gap: 1rem;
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
export class CatalogPageComponent implements OnInit {
  private readonly catalog = inject(CatalogApiService);

  readonly courses = signal<readonly CourseSummary[]>([]);
  readonly categories = signal<readonly Category[]>([]);
  readonly tags = signal<readonly Tag[]>([]);
  readonly total = signal(0);
  readonly page = signal(0);
  readonly pageSize = PAGE_SIZE;
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  query = '';
  category = '';
  tag = '';
  level = '';
  sort: CatalogSort = 'createdAt';

  ngOnInit(): void {
    this.loadFilters();
    this.loadCourses();
  }

  levelLabel(level: CourseLevel): string {
    return LEVEL_LABELS[level];
  }

  onSearch(event: SubmitEvent): void {
    event.preventDefault();
    this.page.set(0);
    this.loadCourses();
  }

  changePage(page: number): void {
    if (page < 0) {
      return;
    }
    this.page.set(page);
    this.loadCourses();
  }

  async loadCourses(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const result = await firstValueFrom(
        this.catalog.listCourses({
          query: this.query.trim() || undefined,
          category: this.category || undefined,
          tag: this.tag || undefined,
          level: (this.level || undefined) as CourseLevel | undefined,
          sort: this.sort,
          page: this.page(),
          size: this.pageSize,
        }),
      );
      this.courses.set(result.items);
      this.total.set(result.total);
      this.page.set(result.page);
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  private async loadFilters(): Promise<void> {
    try {
      this.categories.set(await firstValueFrom(this.catalog.listCategories()));
    } catch {
      this.categories.set([]);
    }
    try {
      this.tags.set(await firstValueFrom(this.catalog.listTags()));
    } catch {
      this.tags.set([]);
    }
  }
}
