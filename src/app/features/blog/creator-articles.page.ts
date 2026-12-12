import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { SessionService } from '../../core/auth/session.service';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { SafeMarkdownComponent } from '../community/components/safe-markdown.component';
import { CommunityApiService } from '../community/data-access/community-api.service';
import {
  ARTICLE_STATUS_LABELS,
  type Article,
  type ArticleLicense,
  type ArticleRequest,
  type ArticleRevision,
  type CoauthorRole,
  type EditorialReview,
} from '../community/data-access/community.models';
import { formatDateTimePtBr } from '../../shared/format-date';

/**
 * Editor de artigos do criador (C03): rascunho Markdown/LaTeX (texto),
 * coautoria, revisão editorial e publicação/agendamento UTC. Publicação
 * exige APPROVED no backend; editar aprovado/em revisão volta a rascunho.
 */
@Component({
  selector: 'app-creator-articles-page',
  imports: [FormsModule, SafeMarkdownComponent, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Meus artigos</h1>
    @if (error()) {
      <p class="notice-error" role="alert">{{ error() }}</p>
    }

    <form (ngSubmit)="save()" aria-label="Editor de artigo">
      <h2>{{ editingId() ? 'Editar artigo' : 'Novo artigo' }}</h2>
      <label>
        Título
        <input class="field-input" name="title" [(ngModel)]="title" maxlength="200" required />
      </label>
      <label>
        Resumo
        <textarea
          class="field-textarea"
          name="summary"
          [(ngModel)]="summary"
          maxlength="500"
          rows="2"
        ></textarea>
      </label>
      <label>
        Conteúdo (Markdown; LaTeX como texto entre $…$ ou $$…$$)
        <textarea
          class="field-textarea"
          name="contentMarkdown"
          [(ngModel)]="contentMarkdown"
          maxlength="100000"
          rows="12"
          required
        ></textarea>
      </label>
      <label>
        Slug (opcional)
        <input class="field-input" name="slug" [(ngModel)]="slug" maxlength="120" />
      </label>
      <label>
        Licença
        <select class="field-select" name="license" [(ngModel)]="license">
          @for (option of licenses; track option) {
            <option [value]="option">{{ option }}</option>
          }
        </select>
      </label>
      <label>
        Tags (separadas por vírgula, máx. 10)
        <input class="field-input" name="tags" [(ngModel)]="tags" />
      </label>
      <label>
        DOI (opcional)
        <input class="field-input" name="doi" [(ngModel)]="doi" maxlength="200" />
      </label>
      <label>
        BibTeX (opcional)
        <textarea
          class="field-textarea"
          name="bibtex"
          [(ngModel)]="bibtex"
          maxlength="5000"
          rows="3"
        ></textarea>
      </label>
      <button type="submit" class="btn btn-primary" [disabled]="busy()">
        {{ editingId() ? 'Salvar nova versão' : 'Criar rascunho' }}
      </button>
      @if (editingId()) {
        <button type="button" class="btn btn-ghost" (click)="resetForm()">Cancelar edição</button>
      }
    </form>

    @if (contentMarkdown) {
      <section aria-label="Prévia do artigo">
        <h2>Prévia (renderização segura)</h2>
        <app-safe-markdown [content]="contentMarkdown" />
      </section>
    }

    <h2>Artigos e coautorias</h2>
    @if (loading()) {
      <app-skeleton [lines]="4" />
    } @else if (articles().length === 0) {
      <p>Nenhum artigo ainda.</p>
    } @else {
      <ul class="articles">
        @for (article of articles(); track article.id) {
          <li>
            <strong>{{ article.title }}</strong> — {{ statusLabel(article) }} · /artigos/{{
              article.slug
            }}
            · versão {{ article.version }}
            @if (article.scheduledAt) {
              · agendado para {{ formatDateTime(article.scheduledAt) }}
            }
            <div class="actions">
              <button type="button" class="btn btn-secondary" (click)="edit(article)">
                Editar
              </button>
              @if (article.status === 'DRAFT') {
                <button
                  type="button"
                  class="btn btn-secondary"
                  [disabled]="busy()"
                  (click)="submitReview(article)"
                >
                  Enviar para revisão
                </button>
              }
              @if (article.status === 'APPROVED') {
                <label>
                  Agendar (UTC, opcional)
                  <input
                    class="field-input"
                    type="datetime-local"
                    [name]="'schedule-' + article.id"
                    [(ngModel)]="schedule[article.id]"
                  />
                </label>
                <button
                  type="button"
                  class="btn btn-primary"
                  [disabled]="busy()"
                  (click)="publish(article)"
                >
                  Publicar/agendar
                </button>
              }
              <button type="button" class="btn btn-ghost" (click)="showHistory(article)">
                Revisões e histórico
              </button>
              @if (article.authorId === session.user()?.id) {
                <button
                  type="button"
                  class="btn btn-ghost"
                  [disabled]="busy()"
                  (click)="remove(article)"
                >
                  Remover artigo
                </button>
              }
            </div>
            @if (article.coauthors.length) {
              <ul>
                @for (coauthor of article.coauthors; track coauthor.userId) {
                  <li>
                    {{ coauthor.userId }} —
                    {{ coauthor.role === 'COAUTHOR' ? 'coautor' : 'editor' }}
                    @if (article.authorId === session.user()?.id) {
                      <button
                        type="button"
                        class="btn btn-ghost"
                        (click)="removeCoauthor(article, coauthor.userId)"
                      >
                        Remover coautor
                      </button>
                    }
                  </li>
                }
              </ul>
            }
            @if (article.authorId === session.user()?.id) {
              <form (ngSubmit)="addCoauthor(article)" aria-label="Adicionar coautor">
                <label>
                  ID do coautor/editor
                  <input
                    class="field-input"
                    [name]="'coauthor-' + article.id"
                    [(ngModel)]="coauthorId[article.id]"
                    required
                  />
                </label>
                <label>
                  Papel
                  <select
                    class="field-select"
                    [name]="'coauthor-role-' + article.id"
                    [(ngModel)]="coauthorRole[article.id]"
                  >
                    <option value="COAUTHOR">Coautor</option>
                    <option value="EDITOR">Editor</option>
                  </select>
                </label>
                <button type="submit" class="btn btn-secondary" [disabled]="busy()">
                  Adicionar coautor
                </button>
              </form>
            }
          </li>
        }
      </ul>
    }

    @if (historyArticle()) {
      <section aria-label="Histórico do artigo">
        <h2>Histórico: {{ historyArticle()!.title }}</h2>
        <h3>Versões</h3>
        <ul>
          @for (revision of revisions(); track revision.id) {
            <li>
              Versão {{ revision.version }} — {{ revision.title }} ({{
                formatDateTime(revision.createdAt)
              }})
            </li>
          }
        </ul>
        <h3>Revisão editorial</h3>
        <ul>
          @for (review of reviews(); track review.id) {
            <li>
              {{ review.decision === 'APPROVE' ? 'Aprovado' : 'Alterações pedidas' }}
              @if (review.note) {
                — {{ review.note }}
              }
              ({{ formatDateTime(review.createdAt) }})
            </li>
          }
        </ul>
      </section>
    }
  `,
  styles: `
    form {
      display: grid;
      gap: 0.75rem;
      margin-bottom: 1.5rem;
    }
    .articles {
      list-style: none;
      padding-left: 0;
    }
    .articles > li {
      padding: 1rem;
      margin-bottom: 1rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: end;
      margin-top: 0.5rem;
    }
    .notice-error {
      color: var(--color-danger);
    }
  `,
})
export class CreatorArticlesPageComponent implements OnInit {
  protected readonly formatDateTime = formatDateTimePtBr;
  private readonly api = inject(CommunityApiService);
  private readonly toast = inject(ToastService);
  readonly session = inject(SessionService);

  readonly articles = signal<readonly Article[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly editingId = signal<string | null>(null);
  readonly historyArticle = signal<Article | null>(null);
  readonly revisions = signal<readonly ArticleRevision[]>([]);
  readonly reviews = signal<readonly EditorialReview[]>([]);
  readonly licenses: readonly ArticleLicense[] = [
    'CC-BY-4.0',
    'CC-BY-SA-4.0',
    'CC-BY-NC-4.0',
    'CC0-1.0',
    'ALL-RIGHTS-RESERVED',
  ];

  title = '';
  summary = '';
  contentMarkdown = '';
  slug = '';
  license: ArticleLicense = 'CC-BY-4.0';
  tags = '';
  doi = '';
  bibtex = '';
  schedule: Record<string, string> = {};
  coauthorId: Record<string, string> = {};
  coauthorRole: Record<string, CoauthorRole> = {};

  ngOnInit(): void {
    void this.load();
  }

  statusLabel(article: Article): string {
    return ARTICLE_STATUS_LABELS[article.status];
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.articles.set(await firstValueFrom(this.api.myArticles()));
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  private request(): ArticleRequest {
    return {
      title: this.title.trim(),
      summary: this.summary.trim() || undefined,
      contentMarkdown: this.contentMarkdown,
      slug: this.slug.trim() || undefined,
      license: this.license,
      tags: this.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean)
        .slice(0, 10),
      doi: this.doi.trim() || undefined,
      bibtex: this.bibtex.trim() || undefined,
    };
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  private replace(updated: Article): void {
    this.articles.update((current) => {
      const exists = current.some((article) => article.id === updated.id);
      return exists
        ? current.map((article) => (article.id === updated.id ? updated : article))
        : [updated, ...current];
    });
  }

  save(): Promise<void> {
    return this.run(async () => {
      const editingId = this.editingId();
      const saved = await firstValueFrom(
        editingId
          ? this.api.updateArticle(editingId, this.request())
          : this.api.createArticle(this.request()),
      );
      this.replace(saved);
      this.resetForm();
      this.toast.success(editingId ? 'Nova versão salva.' : 'Rascunho criado.');
    });
  }

  edit(article: Article): void {
    this.editingId.set(article.id);
    this.title = article.title;
    this.summary = article.summary ?? '';
    this.contentMarkdown = article.contentMarkdown;
    this.slug = article.slug;
    this.license = article.license;
    this.tags = article.tags.join(', ');
    this.doi = article.doi ?? '';
    this.bibtex = article.bibtex ?? '';
  }

  resetForm(): void {
    this.editingId.set(null);
    this.title = '';
    this.summary = '';
    this.contentMarkdown = '';
    this.slug = '';
    this.license = 'CC-BY-4.0';
    this.tags = '';
    this.doi = '';
    this.bibtex = '';
  }

  submitReview(article: Article): Promise<void> {
    return this.run(async () => {
      this.replace(await firstValueFrom(this.api.submitReview(article.id)));
      this.toast.success('Artigo enviado para revisão editorial.');
    });
  }

  publish(article: Article): Promise<void> {
    return this.run(async () => {
      const local = this.schedule[article.id];
      const scheduledAt = local ? new Date(`${local}:00Z`).toISOString() : null;
      this.replace(await firstValueFrom(this.api.publishArticle(article.id, scheduledAt)));
      this.toast.success(scheduledAt ? 'Artigo agendado (UTC).' : 'Artigo publicado.');
    });
  }

  remove(article: Article): Promise<void> {
    return this.run(async () => {
      await firstValueFrom(this.api.deleteArticle(article.id));
      this.articles.update((current) => current.filter((item) => item.id !== article.id));
      this.toast.success('Artigo removido.');
    });
  }

  addCoauthor(article: Article): Promise<void> {
    return this.run(async () => {
      const userId = (this.coauthorId[article.id] ?? '').trim();
      const role = this.coauthorRole[article.id] ?? 'COAUTHOR';
      this.replace(await firstValueFrom(this.api.addCoauthor(article.id, userId, role)));
      this.coauthorId[article.id] = '';
    });
  }

  removeCoauthor(article: Article, userId: string): Promise<void> {
    return this.run(async () => {
      this.replace(await firstValueFrom(this.api.removeCoauthor(article.id, userId)));
    });
  }

  async showHistory(article: Article): Promise<void> {
    this.error.set(null);
    try {
      const [revisions, reviews] = await Promise.all([
        firstValueFrom(this.api.articleRevisions(article.id)),
        firstValueFrom(this.api.articleReviews(article.id)),
      ]);
      this.historyArticle.set(article);
      this.revisions.set(revisions);
      this.reviews.set(reviews);
    } catch (error) {
      this.error.set(problemMessage(error));
    }
  }
}
