import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../../core/http/problem-details';
import { ToastService } from '../../../core/toast/toast.service';
import { CommunityApiService } from '../data-access/community-api.service';
import {
  mergeById,
  REACTION_LABELS,
  type Post,
  type PostComment,
  type ReactionType,
} from '../data-access/community.models';
import { ReportButtonComponent } from './report-button.component';
import { SafeMarkdownComponent } from './safe-markdown.component';
import { formatDateTimePtBr } from '../../../shared/format-date';

@Component({
  selector: 'app-post-card',
  imports: [FormsModule, RouterLink, ReportButtonComponent, SafeMarkdownComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="post">
      <header>
        <span class="avatar" aria-hidden="true">{{ initials() }}</span>
        <a [routerLink]="['/usuarios', post().authorId]">{{ post().authorDisplayName }}</a>
        <span class="muted">
          · {{ formatDateTime(post().createdAt) }} · {{ visibilityLabel() }}</span
        >
        @if (post().status !== 'PUBLISHED') {
          <span class="muted"> · {{ post().status === 'HIDDEN' ? 'oculto' : 'removido' }}</span>
        }
      </header>

      @if (editing()) {
        <form (ngSubmit)="saveEdit()">
          <label>
            Editar post
            <textarea
              class="field-textarea"
              name="editContent"
              [(ngModel)]="editContent"
              maxlength="5000"
              rows="4"
              required
            ></textarea>
          </label>
          <button type="submit" class="btn btn-primary" [disabled]="busy()">Salvar edição</button>
          <button type="button" class="btn btn-ghost" (click)="editing.set(false)">Cancelar</button>
        </form>
      } @else if (post().kind === 'CODE') {
        <pre><code>{{ post().content }}</code></pre>
        @if (post().codeLanguage) {
          <p class="muted">Linguagem: {{ post().codeLanguage }}</p>
        }
      } @else {
        <app-safe-markdown [content]="post().content" />
      }

      @if (post().sharedType === 'COURSE' && post().sharedReference) {
        <p>
          Curso compartilhado:
          <a [routerLink]="['/cursos', post().sharedReference]">{{ post().sharedReference }}</a>
        </p>
      }
      @if (post().sharedType === 'CERTIFICATE' && post().sharedReference) {
        <p>
          Certificado compartilhado:
          <a [routerLink]="['/certificados/verificar', post().sharedReference]">
            verificar certificado
          </a>
        </p>
      }

      <div class="actions" role="group" aria-label="Reações ao post">
        @for (reaction of reactions; track reaction) {
          <button
            type="button"
            class="btn btn-ghost"
            [attr.aria-pressed]="post().myReactions.includes(reaction)"
            [disabled]="busy() || !authenticated()"
            (click)="toggleReaction(reaction)"
          >
            {{ reactionLabel(reaction) }} ({{ post().reactionCounts[reaction] ?? 0 }})
          </button>
        }
        <button type="button" class="btn btn-ghost" (click)="toggleComments()">
          Comentários ({{ post().commentCount }})
        </button>
        @if (authenticated()) {
          <button type="button" class="btn btn-ghost" [disabled]="busy()" (click)="toggleSave()">
            {{ post().savedByMe ? 'Remover dos salvos' : 'Salvar' }}
          </button>
        }
      </div>

      @if (authenticated() && isOwn()) {
        <div class="actions">
          <button type="button" class="btn btn-ghost" (click)="startEdit()">Editar</button>
          <button type="button" class="btn btn-ghost" [disabled]="busy()" (click)="remove()">
            Remover post
          </button>
        </div>
      } @else if (authenticated()) {
        <app-report-button targetType="POST" [targetId]="post().id" />
      }

      @if (error()) {
        <p class="notice-error" role="alert">{{ error() }}</p>
      }

      @if (commentsOpen()) {
        <section aria-label="Comentários do post">
          @if (commentsLoading()) {
            <p>Carregando comentários…</p>
          } @else {
            <ul class="comments">
              @for (comment of comments(); track comment.id) {
                <li>
                  <a [routerLink]="['/usuarios', comment.authorId]">
                    {{ comment.authorDisplayName }}
                  </a>
                  <app-safe-markdown [content]="comment.content" />
                  @if (authenticated() && comment.authorId === currentUserId()) {
                    <button type="button" class="btn btn-ghost" (click)="removeComment(comment)">
                      Remover comentário
                    </button>
                  } @else if (authenticated()) {
                    <app-report-button targetType="COMMENT" [targetId]="comment.id" />
                  }
                </li>
              }
            </ul>
            @if (commentsCursor()) {
              <button type="button" class="btn btn-secondary" (click)="loadMoreComments()">
                Carregar mais comentários
              </button>
            }
          }
          @if (authenticated()) {
            <form (ngSubmit)="addComment()">
              <label>
                Seu comentário
                <textarea
                  class="field-textarea"
                  name="newComment"
                  [(ngModel)]="newComment"
                  maxlength="2000"
                  rows="2"
                  required
                ></textarea>
              </label>
              <button type="submit" class="btn btn-secondary" [disabled]="busy()">Comentar</button>
            </form>
          }
        </section>
      }
    </article>
  `,
  styles: `
    .post {
      padding: 1.25rem;
      margin-bottom: 1rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface-raised);
      box-shadow: var(--shadow-card);
    }

    .post header {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.55rem;
      margin-bottom: 0.75rem;
    }

    .avatar {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.5rem;
      height: 2.5rem;
      border-radius: 50%;
      background: var(--gradient-brand);
      color: var(--color-on-primary);
      font-weight: 800;
      font-size: 0.9rem;
    }

    .post header a {
      font-weight: 750;
      text-decoration: none;
    }

    .post header a:hover {
      text-decoration: underline;
    }

    .muted {
      color: var(--color-text-muted);
      font-size: 0.92rem;
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      margin-top: 0.75rem;
      padding-top: 0.75rem;
      border-top: 1px solid var(--color-border);
    }

    .actions .btn {
      min-height: 2.4rem;
      padding: 0.35rem 0.75rem;
      border-radius: var(--radius-pill);
      font-size: 0.92rem;
    }

    .actions .btn[aria-pressed='true'] {
      background: var(--color-primary);
      color: var(--color-on-primary);
    }

    .comments {
      list-style: none;
      margin: 1rem 0;
      padding: 0 0 0 1rem;
      border-left: 3px solid var(--color-border);
      display: grid;
      gap: 1rem;
    }

    form {
      display: grid;
      gap: 0.75rem;
      margin-top: 1rem;
    }

    form label {
      display: grid;
      gap: 0.35rem;
    }

    form .btn {
      justify-self: end;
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
export class PostCardComponent {
  protected readonly formatDateTime = formatDateTimePtBr;
  private readonly api = inject(CommunityApiService);
  private readonly toast = inject(ToastService);

  readonly post = input.required<Post>();
  readonly currentUserId = input<string | null>(null);
  readonly authenticated = input(false);
  readonly changed = output<Post>();
  readonly removed = output<string>();

  readonly reactions: readonly ReactionType[] = ['LIKE', 'INSIGHTFUL', 'CELEBRATE', 'SUPPORT'];
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly editing = signal(false);
  readonly commentsOpen = signal(false);
  readonly commentsLoading = signal(false);
  readonly comments = signal<readonly PostComment[]>([]);
  readonly commentsCursor = signal<string | null>(null);
  editContent = '';
  newComment = '';

  isOwn(): boolean {
    return this.currentUserId() !== null && this.post().authorId === this.currentUserId();
  }

  initials(): string {
    return this.post()
      .authorDisplayName.split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');
  }

  visibilityLabel(): string {
    return { PUBLIC: 'público', FOLLOWERS: 'seguidores', PRIVATE: 'privado' }[
      this.post().visibility
    ];
  }

  reactionLabel(reaction: ReactionType): string {
    return REACTION_LABELS[reaction];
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

  toggleReaction(reaction: ReactionType): Promise<void> {
    const active = this.post().myReactions.includes(reaction);
    return this.run(async () => {
      const updated = await firstValueFrom(
        active
          ? this.api.removeReaction(this.post().id, reaction)
          : this.api.react(this.post().id, reaction),
      );
      this.changed.emit(updated);
    });
  }

  toggleSave(): Promise<void> {
    return this.run(async () => {
      if (this.post().savedByMe) {
        await firstValueFrom(this.api.unsavePost(this.post().id));
        this.changed.emit({ ...this.post(), savedByMe: false });
      } else {
        this.changed.emit(await firstValueFrom(this.api.savePost(this.post().id)));
      }
    });
  }

  startEdit(): void {
    this.editContent = this.post().content;
    this.editing.set(true);
  }

  saveEdit(): Promise<void> {
    return this.run(async () => {
      const updated = await firstValueFrom(
        this.api.updatePost(this.post().id, {
          content: this.editContent.trim(),
          kind: this.post().kind,
          codeLanguage: this.post().codeLanguage ?? undefined,
          visibility: this.post().visibility,
        }),
      );
      this.editing.set(false);
      this.changed.emit(updated);
    });
  }

  remove(): Promise<void> {
    return this.run(async () => {
      await firstValueFrom(this.api.deletePost(this.post().id));
      this.toast.success('Post removido.');
      this.removed.emit(this.post().id);
    });
  }

  async toggleComments(): Promise<void> {
    this.commentsOpen.update((open) => !open);
    if (this.commentsOpen() && this.comments().length === 0) {
      await this.loadComments(null);
    }
  }

  private async loadComments(cursor: string | null): Promise<void> {
    this.commentsLoading.set(true);
    this.error.set(null);
    try {
      const page = await firstValueFrom(this.api.listComments(this.post().id, cursor));
      this.comments.update((current) => mergeById(current, page.items));
      this.commentsCursor.set(page.nextCursor);
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.commentsLoading.set(false);
    }
  }

  loadMoreComments(): Promise<void> {
    return this.loadComments(this.commentsCursor());
  }

  addComment(): Promise<void> {
    return this.run(async () => {
      const comment = await firstValueFrom(
        this.api.addComment(this.post().id, this.newComment.trim()),
      );
      this.newComment = '';
      this.comments.update((current) => mergeById(current, [comment]));
      this.changed.emit({ ...this.post(), commentCount: this.post().commentCount + 1 });
    });
  }

  removeComment(comment: PostComment): Promise<void> {
    return this.run(async () => {
      await firstValueFrom(this.api.deleteComment(this.post().id, comment.id));
      this.comments.update((current) => current.filter((item) => item.id !== comment.id));
    });
  }
}
