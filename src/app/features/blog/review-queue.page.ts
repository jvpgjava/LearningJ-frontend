import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { SafeMarkdownComponent } from '../community/components/safe-markdown.component';
import { CommunityApiService } from '../community/data-access/community-api.service';
import type { Article, ReviewDecision } from '../community/data-access/community.models';

/**
 * Fila de revisão editorial (C03), só com content:moderate (guard de UX;
 * backend nega 403 e impede o autor de revisar o próprio artigo).
 * Revisão editorial é fluxo de publicação, não peer review científico.
 */
@Component({
  selector: 'app-review-queue-page',
  imports: [FormsModule, SafeMarkdownComponent, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Revisão editorial</h1>
    <p>Publicação exige aprovação editorial. Você não pode revisar o próprio artigo.</p>
    @if (loading()) {
      <app-skeleton [lines]="4" />
    } @else if (error()) {
      <p class="notice-error" role="alert">{{ error() }}</p>
      <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
    } @else if (articles().length === 0) {
      <p>Nenhum artigo aguardando revisão.</p>
    } @else {
      @for (article of articles(); track article.id) {
        <article class="card">
          <h2>{{ article.title }}</h2>
          <p class="muted">/artigos/{{ article.slug }} · versão {{ article.version }}</p>
          <app-safe-markdown [content]="article.contentMarkdown" />
          <form (ngSubmit)="review(article)" [attr.aria-label]="'Revisar ' + article.title">
            <label>
              Nota da revisão
              <textarea
                class="field-textarea"
                [name]="'note-' + article.id"
                [(ngModel)]="notes[article.id]"
                maxlength="2000"
                rows="2"
              ></textarea>
            </label>
            <button
              type="button"
              class="btn btn-primary"
              [disabled]="busy()"
              (click)="review(article, 'APPROVE')"
            >
              Aprovar artigo
            </button>
            <button
              type="button"
              class="btn btn-secondary"
              [disabled]="busy()"
              (click)="review(article, 'REQUEST_CHANGES')"
            >
              Pedir alterações
            </button>
          </form>
        </article>
      }
    }
  `,
  styles: `
    .card {
      padding: 1rem;
      margin-bottom: 1rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
    }
    form {
      display: grid;
      gap: 0.5rem;
    }
    .muted {
      color: var(--color-text-muted);
    }
    .notice-error {
      color: var(--color-danger);
    }
  `,
})
export class ReviewQueuePageComponent implements OnInit {
  private readonly api = inject(CommunityApiService);
  private readonly toast = inject(ToastService);

  readonly articles = signal<readonly Article[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  notes: Record<string, string> = {};

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.articles.set(await firstValueFrom(this.api.reviewQueue()));
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async review(article: Article, decision: ReviewDecision = 'APPROVE'): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(
        this.api.reviewArticle(article.id, decision, this.notes[article.id]?.trim() || undefined),
      );
      this.articles.update((current) => current.filter((item) => item.id !== article.id));
      this.toast.success(
        decision === 'APPROVE' ? 'Artigo aprovado.' : 'Alterações pedidas ao autor.',
      );
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
