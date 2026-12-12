import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { CourseCardComponent } from '../../shared/ui/course-card/course-card.component';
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
const LEVELS: readonly { value: CourseLevel | ''; label: string }[] = [
  { value: '', label: 'Todos' },
  { value: 'BEGINNER', label: 'Iniciante' },
  { value: 'INTERMEDIATE', label: 'Intermediário' },
  { value: 'ADVANCED', label: 'Avançado' },
  { value: 'ALL', label: 'Todos os níveis' },
];

@Component({
  selector: 'app-catalog-page',
  imports: [FormsModule, CourseCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-head">
      <p class="eyebrow">Catálogo público</p>
      <h1>Cursos</h1>
      <p class="lead">
        Todos os cursos publicados na LearningJ — gratuitos, com certificado e tutor de IA.
      </p>
    </div>

    <div class="catalog-layout">
      <aside class="filters-panel" [class.open]="filtersOpen()" aria-label="Filtros do catálogo">
        <form (submit)="onSearch($event)" novalidate aria-label="Buscar cursos">
          <div class="filter-group">
            <label class="filter-title" for="busca-catalogo">Buscar</label>
            <div class="search-pill">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.8-3.8" stroke-linecap="round" />
              </svg>
              <input
                id="busca-catalogo"
                type="search"
                name="query"
                [(ngModel)]="query"
                placeholder="Título ou descrição"
                autocomplete="off"
              />
            </div>
            <button type="submit" class="btn btn-primary search-button">Buscar</button>
          </div>

          <fieldset class="filter-group">
            <legend class="filter-title">Categoria</legend>
            <label class="radio-row">
              <input
                type="radio"
                name="category"
                value=""
                [(ngModel)]="category"
                (ngModelChange)="applyFilters()"
              />
              Todas
            </label>
            @for (item of categories(); track item.id) {
              <label class="radio-row">
                <input
                  type="radio"
                  name="category"
                  [value]="item.slug"
                  [(ngModel)]="category"
                  (ngModelChange)="applyFilters()"
                />
                {{ item.name }}
              </label>
            }
          </fieldset>

          <fieldset class="filter-group">
            <legend class="filter-title">Nível</legend>
            @for (item of levels; track item.value) {
              <label class="radio-row">
                <input
                  type="radio"
                  name="level"
                  [value]="item.value"
                  [(ngModel)]="level"
                  (ngModelChange)="applyFilters()"
                />
                {{ item.label }}
              </label>
            }
          </fieldset>

          <div class="filter-group">
            <label class="filter-title" for="filtro-tag">Tag</label>
            <select
              id="filtro-tag"
              class="field-select"
              name="tag"
              [(ngModel)]="tag"
              (ngModelChange)="applyFilters()"
            >
              <option value="">Todas</option>
              @for (item of tags(); track item.id) {
                <option [value]="item.slug">{{ item.name }}</option>
              }
            </select>
          </div>

          @if (hasActiveFilters()) {
            <button type="button" class="btn btn-secondary clear-button" (click)="clearFilters()">
              Limpar filtros
            </button>
          }
        </form>
      </aside>

      <section class="results" aria-label="Resultados do catálogo">
        <div class="results-bar">
          <button
            type="button"
            class="btn btn-secondary filters-toggle"
            (click)="filtersOpen.update((open) => !open)"
            [attr.aria-expanded]="filtersOpen()"
          >
            Filtros
          </button>
          @if (!loading() && !error()) {
            <p class="meta result-count">
              {{ total() }} {{ total() === 1 ? 'curso publicado' : 'cursos publicados' }}.
            </p>
          }
          <label class="sort-label">
            Ordenar por
            <select
              class="field-select"
              name="sort"
              [(ngModel)]="sort"
              (ngModelChange)="applyFilters()"
            >
              <option value="createdAt">Mais recentes</option>
              <option value="title">Título</option>
              <option value="workloadHours">Carga horária</option>
            </select>
          </label>
        </div>

        @if (loading()) {
          <div class="course-grid" aria-label="Carregando cursos">
            @for (item of [1, 2, 3, 4, 5, 6]; track item) {
              <div class="skeleton-card">
                <div class="skeleton-block skeleton-cover"></div>
                <div class="skeleton-block skeleton-line"></div>
                <div class="skeleton-block skeleton-line short"></div>
                <div class="skeleton-block skeleton-line foot"></div>
              </div>
            }
          </div>
        } @else if (error()) {
          <p class="notice notice-error" role="alert">{{ error() }}</p>
          <p>
            <button type="button" class="btn btn-secondary" (click)="loadCourses()">
              Tentar novamente
            </button>
          </p>
        } @else if (courses().length === 0) {
          <div class="empty-state">
            <h2>Nenhum curso por aqui… ainda</h2>
            <p>
              Nenhum curso publicado encontrado com esses filtros. Tente outra busca ou limpe os
              filtros para ver todo o catálogo.
            </p>
            <button type="button" class="btn btn-primary" (click)="clearFilters()">
              Limpar filtros
            </button>
          </div>
        } @else {
          <ul class="course-grid">
            @for (course of courses(); track course.id) {
              <li>
                <app-course-card [course]="course" [categoryLabel]="selectedCategoryName()" />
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
      </section>
    </div>
  `,
  styles: `
    .catalog-layout {
      display: grid;
      grid-template-columns: 16.5rem minmax(0, 1fr);
      gap: 2rem;
      align-items: start;
    }
    .filters-panel {
      position: sticky;
      top: calc(var(--header-height) + 1.25rem);
      padding: 1.25rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
    }
    .filter-group {
      margin: 0 0 1.5rem;
      padding: 0;
      border: none;
    }
    .filter-title {
      display: block;
      margin-bottom: 0.65rem;
      font-size: 0.82rem;
      font-weight: 800;
      letter-spacing: 0.09em;
      text-transform: uppercase;
      color: var(--color-text);
    }
    .search-button,
    .clear-button {
      width: 100%;
      margin-top: 0.7rem;
    }
    .radio-row {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      min-height: 2.75rem;
      padding: 0.3rem 0.5rem;
      border-radius: var(--radius-sm);
      font-weight: 500;
      cursor: pointer;
    }
    .radio-row:hover {
      background: var(--color-surface-raised);
    }
    .results-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.75rem 1.25rem;
      margin-bottom: 1.25rem;
    }
    .result-count {
      margin: 0;
      font-size: 1rem;
    }
    .sort-label {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      margin-left: auto;
      font-weight: 600;
      white-space: nowrap;
    }
    .filters-toggle {
      display: none;
    }
    .course-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(17.5rem, 100%), 1fr));
      gap: 1.1rem;
      margin: 0;
      padding: 0;
      list-style: none;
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
    }
    .skeleton-line.foot {
      width: 40%;
      margin-bottom: 1.1rem;
    }
    .pagination {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 1rem;
      margin-top: 2rem;
    }
    @media (max-width: 900px) {
      .catalog-layout {
        grid-template-columns: 1fr;
        gap: 1rem;
      }
      .filters-panel {
        position: static;
        display: none;
      }
      .filters-panel.open {
        display: block;
      }
      .filters-toggle {
        display: inline-flex;
      }
      .sort-label {
        margin-left: 0;
      }
    }
  `,
})
export class CatalogPageComponent implements OnInit {
  private readonly catalog = inject(CatalogApiService);
  private readonly route = inject(ActivatedRoute);

  readonly levels = LEVELS;
  readonly courses = signal<readonly CourseSummary[]>([]);
  readonly categories = signal<readonly Category[]>([]);
  readonly tags = signal<readonly Tag[]>([]);
  readonly total = signal(0);
  readonly page = signal(0);
  readonly pageSize = PAGE_SIZE;
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly filtersOpen = signal(false);

  query = '';
  category = '';
  tag = '';
  level = '';
  sort: CatalogSort = 'createdAt';

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    this.query = params.get('query') ?? '';
    this.category = params.get('category') ?? '';
    this.tag = params.get('tag') ?? '';
    const level = params.get('level') ?? '';
    this.level = LEVELS.some((item) => item.value === level) ? level : '';
    const sort = params.get('sort');
    if (sort === 'createdAt' || sort === 'title' || sort === 'workloadHours') {
      this.sort = sort;
    }
    this.loadFilters();
    this.loadCourses();
  }

  levelLabel(level: CourseLevel): string {
    return LEVEL_LABELS[level];
  }

  hasActiveFilters(): boolean {
    return Boolean(this.query.trim() || this.category || this.tag || this.level);
  }

  selectedCategoryName(): string | null {
    if (!this.category) {
      return null;
    }
    return this.categories().find((item) => item.slug === this.category)?.name ?? null;
  }

  onSearch(event: SubmitEvent): void {
    event.preventDefault();
    this.applyFilters();
  }

  applyFilters(): void {
    this.page.set(0);
    this.loadCourses();
  }

  clearFilters(): void {
    this.query = '';
    this.category = '';
    this.tag = '';
    this.level = '';
    this.applyFilters();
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
