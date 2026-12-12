import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { CommunityApiService } from '../community/data-access/community-api.service';
import { mergeById, type Article } from '../community/data-access/community.models';
import { formatDatePtBr } from '../../shared/format-date';

/** Blog público (C03): artigos publicados (e agendados vencidos) por cursor. */
@Component({
  selector: 'app-articles-page',
  imports: [FormsModule, RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-head">
      <p class="eyebrow">Blog da comunidade</p>
      <h1>Artigos</h1>
      <p class="lead">Tutoriais, pesquisas e relatos de quem estuda e ensina na LearningJ.</p>
    </div>
    <form (ngSubmit)="searchTag()" aria-label="Filtrar artigos por tag">
      <label>
        Tag
        <input class="field-input" name="tag" [(ngModel)]="tag" maxlength="60" />
      </label>
      <button type="submit" class="btn btn-secondary">Filtrar</button>
    </form>

    @if (loading()) {
      <app-skeleton [lines]="4" />
    } @else if (error()) {
      <p class="notice-error" role="alert">{{ error() }}</p>
      <button type="button" class="btn btn-secondary" (click)="load(true)">Tentar novamente</button>
    } @else if (articles().length === 0) {
      <div class="empty-state">
        <h2>Nenhum artigo publicado ainda</h2>
        <p>Os primeiros artigos da comunidade vão aparecer aqui.</p>
      </div>
    } @else {
      <ul class="card-grid articles">
        @for (article of articles(); track article.id) {
          <li class="card card-hover article-card">
            <h2>
              <a [routerLink]="['/artigos', article.slug]">{{ article.title }}</a>
            </h2>
            @if (article.summary) {
              <p>{{ article.summary }}</p>
            }
            <p class="muted">
              {{ formatDate(article.publishedAt ?? article.scheduledAt) }} · {{ article.license }}
              @if (article.tags.length) {
                · {{ article.tags.join(', ') }}
              }
            </p>
          </li>
        }
      </ul>
      @if (nextCursor()) {
        <button type="button" class="btn btn-secondary" (click)="load(false)">
          Carregar mais artigos
        </button>
      }
    }
  `,
  styles: `
    form {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      align-items: end;
      margin-bottom: 1.5rem;
    }

    form label {
      display: grid;
      gap: 0.35rem;
      flex: 1 1 16rem;
      max-width: 24rem;
    }

    .articles {
      list-style: none;
      padding-left: 0;
    }

    .article-card {
      display: flex;
      flex-direction: column;
      height: 100%;
      border-top: 4px solid var(--color-primary);
    }

    .article-card h2 {
      margin: 0 0 0.5rem;
      font-size: 1.25rem;
    }

    .article-card h2 a {
      color: var(--color-text);
      text-decoration: none;
    }

    .article-card h2 a:hover {
      text-decoration: underline;
    }

    .article-card .muted {
      margin-top: auto;
      margin-bottom: 0;
      padding-top: 0.75rem;
    }

    .muted {
      color: var(--color-text-muted);
      font-size: 0.92rem;
    }

    .notice-error {
      padding: 0.75rem 1rem;
      border: 1px solid var(--color-danger);
      border-radius: var(--radius-md);
      background: var(--color-danger-bg);
      color: var(--color-danger);
    }
  `,
})
export class ArticlesPageComponent implements OnInit {
  protected readonly formatDate = formatDatePtBr;
  private readonly api = inject(CommunityApiService);

  readonly articles = signal<readonly Article[]>([]);
  readonly nextCursor = signal<string | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  tag = '';
  private activeTag = '';

  ngOnInit(): void {
    void this.load(true);
  }

  searchTag(): Promise<void> {
    this.activeTag = this.tag.trim();
    return this.load(true);
  }

  async load(reset: boolean): Promise<void> {
    if (reset) {
      this.loading.set(true);
      this.articles.set([]);
      this.nextCursor.set(null);
    }
    this.error.set(null);
    try {
      const page = await firstValueFrom(
        this.api.listArticles(this.activeTag || undefined, reset ? null : this.nextCursor()),
      );
      this.articles.update((current) => mergeById(reset ? [] : current, page.items));
      this.nextCursor.set(page.nextCursor);
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
}
