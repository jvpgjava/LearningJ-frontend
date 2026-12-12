import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionService } from '../../core/auth/session.service';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { PostCardComponent } from './components/post-card.component';
import { CommunityApiService } from './data-access/community-api.service';
import {
  mergeById,
  type Post,
  type PostKind,
  type PostVisibility,
  type SharedType,
} from './data-access/community.models';

/** Feed social (C02): cronológico por cursor opaco, sem ranking de atenção. */
@Component({
  selector: 'app-feed-page',
  imports: [FormsModule, RouterLink, PostCardComponent, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Comunidade</h1>
    <p>
      <a routerLink="/artigos">Artigos</a> · <a routerLink="/app/grupos">Grupos de estudo</a> ·
      <a routerLink="/app/moderacao">Minhas denúncias e recursos</a>
    </p>

    <form (ngSubmit)="createPost()" aria-label="Criar post">
      <label>
        Novo post
        <textarea
          class="field-textarea"
          name="content"
          [(ngModel)]="content"
          maxlength="5000"
          rows="4"
          required
          placeholder="Compartilhe texto ou Markdown. HTML não é executado."
        ></textarea>
      </label>
      <label>
        Tipo
        <select class="field-select" name="kind" [(ngModel)]="kind">
          <option value="TEXT">Texto/Markdown</option>
          <option value="CODE">Código</option>
        </select>
      </label>
      @if (kind === 'CODE') {
        <label>
          Linguagem do código
          <input
            class="field-input"
            name="codeLanguage"
            [(ngModel)]="codeLanguage"
            maxlength="30"
          />
        </label>
      }
      <label>
        Visibilidade
        <select class="field-select" name="visibility" [(ngModel)]="visibility">
          <option value="PUBLIC">Público</option>
          <option value="FOLLOWERS">Seguidores</option>
          <option value="PRIVATE">Privado (só eu)</option>
        </select>
      </label>
      <label>
        Compartilhar (opcional)
        <select class="field-select" name="sharedType" [(ngModel)]="sharedType">
          <option value="">Nada</option>
          <option value="COURSE">Curso publicado (slug)</option>
          <option value="CERTIFICATE">Certificado (código de verificação)</option>
        </select>
      </label>
      @if (sharedType) {
        <label>
          {{ sharedType === 'COURSE' ? 'Slug do curso' : 'Código de verificação' }}
          <input
            class="field-input"
            name="sharedReference"
            [(ngModel)]="sharedReference"
            maxlength="128"
            required
          />
        </label>
        <label>
          <input type="checkbox" name="shareOptIn" [(ngModel)]="shareOptIn" />
          Autorizo compartilhar esta referência publicamente (opt-in)
        </label>
      }
      <button type="submit" class="btn btn-primary" [disabled]="publishing()">Publicar post</button>
    </form>

    <div role="tablist" aria-label="Listas da comunidade">
      <button
        type="button"
        role="tab"
        class="btn btn-secondary"
        [attr.aria-selected]="tab() === 'feed'"
        (click)="showTab('feed')"
      >
        Feed
      </button>
      <button
        type="button"
        role="tab"
        class="btn btn-secondary"
        [attr.aria-selected]="tab() === 'saved'"
        (click)="showTab('saved')"
      >
        Salvos
      </button>
    </div>

    @if (loading()) {
      <app-skeleton [lines]="4" />
    } @else if (error()) {
      <p class="notice-error" role="alert">{{ error() }}</p>
      <button type="button" class="btn btn-secondary" (click)="load(true)">Tentar novamente</button>
    } @else if (posts().length === 0) {
      <p>
        {{
          tab() === 'saved'
            ? 'Você ainda não salvou posts.'
            : 'Nenhum post no feed ainda. Publique o primeiro ou siga outras pessoas.'
        }}
      </p>
    } @else {
      @for (post of posts(); track post.id) {
        <app-post-card
          [post]="post"
          [currentUserId]="session.user()?.id ?? null"
          [authenticated]="true"
          (changed)="replacePost($event)"
          (removed)="removePost($event)"
        />
      }
      @if (nextCursor()) {
        <button
          type="button"
          class="btn btn-secondary"
          [disabled]="loadingMore()"
          (click)="load(false)"
        >
          Carregar mais posts
        </button>
      }
    }
  `,
  styles: `
    form {
      display: grid;
      gap: 0.75rem;
      margin-bottom: 1.5rem;
    }
    .notice-error {
      color: var(--color-danger);
    }
  `,
})
export class FeedPageComponent implements OnInit {
  private readonly api = inject(CommunityApiService);
  private readonly toast = inject(ToastService);
  readonly session = inject(SessionService);

  readonly posts = signal<readonly Post[]>([]);
  readonly nextCursor = signal<string | null>(null);
  readonly loading = signal(true);
  readonly loadingMore = signal(false);
  readonly publishing = signal(false);
  readonly error = signal<string | null>(null);
  readonly tab = signal<'feed' | 'saved'>('feed');

  content = '';
  kind: PostKind = 'TEXT';
  codeLanguage = '';
  visibility: PostVisibility = 'PUBLIC';
  sharedType: SharedType | '' = '';
  sharedReference = '';
  shareOptIn = false;

  ngOnInit(): void {
    void this.load(true);
  }

  async showTab(tab: 'feed' | 'saved'): Promise<void> {
    this.tab.set(tab);
    await this.load(true);
  }

  async load(reset: boolean): Promise<void> {
    if (reset) {
      this.loading.set(true);
      this.posts.set([]);
      this.nextCursor.set(null);
    } else {
      this.loadingMore.set(true);
    }
    this.error.set(null);
    try {
      const cursor = reset ? null : this.nextCursor();
      const page = await firstValueFrom(
        this.tab() === 'saved' ? this.api.savedPosts(cursor) : this.api.feed(cursor),
      );
      this.posts.update((current) => mergeById(reset ? [] : current, page.items));
      this.nextCursor.set(page.nextCursor);
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
      this.loadingMore.set(false);
    }
  }

  async createPost(): Promise<void> {
    if (this.sharedType && !this.shareOptIn) {
      this.error.set('Compartilhar curso/certificado exige o opt-in explícito.');
      return;
    }
    this.publishing.set(true);
    this.error.set(null);
    try {
      const post = await firstValueFrom(
        this.api.createPost({
          content: this.content.trim(),
          kind: this.kind,
          codeLanguage: this.kind === 'CODE' && this.codeLanguage ? this.codeLanguage : undefined,
          visibility: this.visibility,
          sharedType: this.sharedType || undefined,
          sharedReference: this.sharedType ? this.sharedReference.trim() : undefined,
          shareOptIn: this.sharedType ? this.shareOptIn : undefined,
        }),
      );
      this.content = '';
      this.sharedReference = '';
      this.shareOptIn = false;
      if (this.tab() === 'feed') {
        this.posts.update((current) => mergeById([post], current));
      }
      this.toast.success('Post publicado.');
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.publishing.set(false);
    }
  }

  replacePost(updated: Post): void {
    this.posts.update((current) =>
      current.map((post) => (post.id === updated.id ? updated : post)),
    );
  }

  removePost(postId: string): void {
    this.posts.update((current) => current.filter((post) => post.id !== postId));
  }
}
