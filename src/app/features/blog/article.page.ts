import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionService } from '../../core/auth/session.service';
import { problemMessage } from '../../core/http/problem-details';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { ReportButtonComponent } from '../community/components/report-button.component';
import { SafeMarkdownComponent } from '../community/components/safe-markdown.component';
import { CommunityApiService } from '../community/data-access/community-api.service';
import type { Article } from '../community/data-access/community.models';
import { formatDatePtBr } from '../../shared/format-date';

/**
 * Leitura pública por slug (C03) com SEO a partir do DTO (seo.metaTitle etc.).
 * Não há SSR nesta aplicação: title/meta são aplicados no cliente; conteúdo
 * privado nunca passa por esta rota (backend só expõe publicado/agendado).
 */
@Component({
  selector: 'app-article-page',
  imports: [RouterLink, ReportButtonComponent, SafeMarkdownComponent, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p><a routerLink="/artigos">← Todos os artigos</a></p>
    @if (loading()) {
      <app-skeleton [lines]="6" />
    } @else if (error()) {
      <p class="notice-error" role="alert">{{ error() }}</p>
      <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
    } @else if (article()) {
      <article class="reading">
        <h1>{{ article()!.title }}</h1>
        <p class="muted">
          <a [routerLink]="['/usuarios', article()!.authorId]">Autor</a>
          @if (article()!.coauthors.length) {
            · {{ article()!.coauthors.length }}
            {{ article()!.coauthors.length === 1 ? 'coautor/editor' : 'coautores/editores' }}
          }
          · {{ formatDate(article()!.publishedAt ?? article()!.scheduledAt) }} ·
          {{ article()!.license }} · versão {{ article()!.version }}
        </p>
        @if (article()!.status === 'SCHEDULED') {
          <p>Artigo agendado já visível conforme o horário de publicação.</p>
        }
        @if (article()!.summary) {
          <p>
            <em>{{ article()!.summary }}</em>
          </p>
        }
        <app-safe-markdown [content]="article()!.contentMarkdown" />
        @if (article()!.tags.length) {
          <p class="muted">Tags: {{ article()!.tags.join(', ') }}</p>
        }
        @if (article()!.doi) {
          <p>
            DOI: <code>{{ article()!.doi }}</code>
          </p>
        }
        @if (article()!.bibtex) {
          <h2>Como citar (BibTeX)</h2>
          <pre><code>{{ article()!.bibtex }}</code></pre>
        }
        @if (session.isAuthenticated() && session.user()?.id !== article()!.authorId) {
          <app-report-button targetType="ARTICLE" [targetId]="article()!.id" />
        }
      </article>
    }
  `,
  styles: `
    .reading {
      max-width: 48rem;
      margin: 0 auto;
      padding: clamp(1.25rem, 4vw, 2.5rem);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background: var(--color-surface-raised);
      box-shadow: var(--shadow-md);
      font-size: 1.05rem;
    }

    .muted {
      color: var(--color-text-muted);
      font-size: 0.95rem;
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
export class ArticlePageComponent implements OnInit {
  protected readonly formatDate = formatDatePtBr;
  private readonly api = inject(CommunityApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  readonly session = inject(SessionService);

  readonly article = signal<Article | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      await this.session.ensureLoaded();
      const slug = this.route.snapshot.paramMap.get('slug') ?? '';
      const article = await firstValueFrom(this.api.articleBySlug(slug));
      this.article.set(article);
      this.title.setTitle(`${article.seo.metaTitle} — LearningJ`);
      this.meta.updateTag({ name: 'description', content: article.seo.metaDescription });
      this.meta.updateTag({ property: 'og:title', content: article.seo.metaTitle });
      this.meta.updateTag({ property: 'og:description', content: article.seo.metaDescription });
      this.meta.updateTag({ property: 'og:type', content: article.seo.ogType });
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
}
