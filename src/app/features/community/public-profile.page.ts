import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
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
  type PublicProfile,
  type Relationship,
} from './data-access/community.models';

/**
 * Perfil público mínimo (C02): sem e-mail. Seguir/bloquear/silenciar são
 * idempotentes; bloquear remove follows nos dois sentidos (backend).
 */
@Component({
  selector: 'app-public-profile-page',
  imports: [FormsModule, RouterLink, PostCardComponent, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loading()) {
      <app-skeleton [lines]="4" />
    } @else if (error()) {
      <p class="notice-error" role="alert">{{ error() }}</p>
      <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
    } @else if (profile()) {
      <h1>{{ profile()!.displayName }}</h1>
      @if (profile()!.headline) {
        <p>{{ profile()!.headline }}</p>
      }
      @if (profile()!.bio) {
        <p>{{ profile()!.bio }}</p>
      }
      <p>
        {{ profile()!.followersCount }} seguidores · {{ profile()!.followingCount }} seguindo ·
        {{ profile()!.postsCount }} posts
      </p>

      @if (isOwn()) {
        <form (ngSubmit)="saveProfile()" aria-label="Editar meu perfil público">
          <h2>Meu perfil público</h2>
          <label>
            Nome de exibição
            <input
              class="field-input"
              name="displayName"
              [(ngModel)]="displayName"
              maxlength="120"
              required
            />
          </label>
          <label>
            Título
            <input class="field-input" name="headline" [(ngModel)]="headline" maxlength="160" />
          </label>
          <label>
            Bio
            <textarea
              class="field-textarea"
              name="bio"
              [(ngModel)]="bio"
              maxlength="500"
              rows="3"
            ></textarea>
          </label>
          <button type="submit" class="btn btn-primary" [disabled]="busy()">
            Salvar perfil público
          </button>
        </form>
      } @else if (session.isAuthenticated()) {
        <div class="actions">
          <button
            type="button"
            class="btn btn-primary"
            [disabled]="busy()"
            (click)="toggleFollow()"
          >
            {{ profile()!.followedByMe ? 'Deixar de seguir' : 'Seguir' }}
          </button>
          <button
            type="button"
            class="btn btn-secondary"
            [disabled]="busy()"
            (click)="toggleMute()"
          >
            {{ profile()!.mutedByMe ? 'Dessilenciar' : 'Silenciar' }}
          </button>
          <button
            type="button"
            class="btn btn-secondary"
            [disabled]="busy()"
            (click)="toggleBlock()"
          >
            {{ profile()!.blockedByMe ? 'Desbloquear' : 'Bloquear' }}
          </button>
        </div>
        @if (profile()!.blockedByMe) {
          <p>Você bloqueou esta pessoa: follows foram removidos e o conteúdo sai do seu feed.</p>
        }
      } @else {
        <p><a routerLink="/entrar">Entre</a> para seguir, silenciar ou bloquear.</p>
      }

      <h2>Posts</h2>
      @if (posts().length === 0) {
        <p>Nenhum post visível.</p>
      } @else {
        @for (post of posts(); track post.id) {
          <app-post-card
            [post]="post"
            [currentUserId]="session.user()?.id ?? null"
            [authenticated]="session.isAuthenticated()"
            (changed)="replacePost($event)"
            (removed)="removePost($event)"
          />
        }
        @if (nextCursor()) {
          <button type="button" class="btn btn-secondary" (click)="loadMorePosts()">
            Carregar mais posts
          </button>
        }
      }
    }
  `,
  styles: `
    form {
      display: grid;
      gap: 0.75rem;
      max-width: 32rem;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .notice-error {
      color: var(--color-danger);
    }
  `,
})
export class PublicProfilePageComponent implements OnInit {
  private readonly api = inject(CommunityApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  readonly session = inject(SessionService);

  readonly profile = signal<PublicProfile | null>(null);
  readonly posts = signal<readonly Post[]>([]);
  readonly nextCursor = signal<string | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  displayName = '';
  headline = '';
  bio = '';

  private get userId(): string {
    return this.route.snapshot.paramMap.get('userId') ?? '';
  }

  isOwn(): boolean {
    return this.session.user()?.id === this.userId;
  }

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      await this.session.ensureLoaded();
      const profile = await firstValueFrom(this.api.publicProfile(this.userId));
      this.profile.set(profile);
      this.displayName = profile.displayName;
      this.headline = profile.headline ?? '';
      this.bio = profile.bio ?? '';
      if (this.session.isAuthenticated()) {
        const page = await firstValueFrom(this.api.userPosts(this.userId));
        this.posts.set(page.items);
        this.nextCursor.set(page.nextCursor);
      }
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async loadMorePosts(): Promise<void> {
    try {
      const page = await firstValueFrom(this.api.userPosts(this.userId, this.nextCursor()));
      this.posts.update((current) => mergeById(current, page.items));
      this.nextCursor.set(page.nextCursor);
    } catch (error) {
      this.error.set(problemMessage(error));
    }
  }

  private async relationship(action: () => Promise<Relationship>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const result = await action();
      this.profile.update((profile) =>
        profile
          ? {
              ...profile,
              followedByMe: result.following,
              blockedByMe: result.blocked,
              mutedByMe: result.muted,
            }
          : profile,
      );
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  toggleFollow(): Promise<void> {
    const following = this.profile()?.followedByMe;
    return this.relationship(() =>
      firstValueFrom(following ? this.api.unfollow(this.userId) : this.api.follow(this.userId)),
    );
  }

  toggleMute(): Promise<void> {
    const muted = this.profile()?.mutedByMe;
    return this.relationship(() =>
      firstValueFrom(muted ? this.api.unmute(this.userId) : this.api.mute(this.userId)),
    );
  }

  toggleBlock(): Promise<void> {
    const blocked = this.profile()?.blockedByMe;
    return this.relationship(() =>
      firstValueFrom(blocked ? this.api.unblock(this.userId) : this.api.block(this.userId)),
    );
  }

  async saveProfile(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const profile = await firstValueFrom(
        this.api.updateMyProfile({
          displayName: this.displayName.trim(),
          headline: this.headline.trim() || undefined,
          bio: this.bio.trim() || undefined,
        }),
      );
      this.profile.set(profile);
      this.toast.success('Perfil público atualizado.');
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.busy.set(false);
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
