import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionService } from '../../core/auth/session.service';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { ReportButtonComponent } from '../community/components/report-button.component';
import { SafeMarkdownComponent } from '../community/components/safe-markdown.component';
import { CommunityApiService } from '../community/data-access/community-api.service';
import { mergeById, type Reply, type Topic } from '../community/data-access/community.models';
import { formatDateTimePtBr } from '../../shared/format-date';

/** Tópico do fórum (C04): respostas por cursor e solução aceita. */
@Component({
  selector: 'app-topic-page',
  imports: [
    FormsModule,
    RouterLink,
    ReportButtonComponent,
    SafeMarkdownComponent,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loading()) {
      <app-skeleton [lines]="5" />
    } @else if (notFound()) {
      <h1>Tópico não encontrado</h1>
      <p>O tópico não existe ou pertence a um grupo privado do qual você não é membro.</p>
      <p><a routerLink="/app/grupos">Voltar aos grupos</a></p>
    } @else if (error() && !topic()) {
      <p class="notice-error" role="alert">{{ error() }}</p>
      <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
    } @else if (topic()) {
      <p><a [routerLink]="['/app/grupos', topic()!.groupId]">← Voltar ao grupo</a></p>
      <h1>{{ topic()!.title }}</h1>
      <p class="muted">
        <a [routerLink]="['/usuarios', topic()!.authorId]">Autor do tópico</a> ·
        {{ topic()!.status === 'OPEN' ? 'aberto' : 'fechado' }} ·
        {{ formatDateTime(topic()!.createdAt) }}
      </p>
      <app-safe-markdown [content]="topic()!.content" />
      @if (error()) {
        <p class="notice-error" role="alert">{{ error() }}</p>
      }

      <div class="actions">
        @if (isTopicAuthor()) {
          <button type="button" class="btn btn-ghost" (click)="startEditTopic()">
            Editar tópico
          </button>
          <button type="button" class="btn btn-ghost" [disabled]="busy()" (click)="removeTopic()">
            Remover tópico
          </button>
        } @else {
          <app-report-button targetType="TOPIC" [targetId]="topic()!.id" />
        }
        @if (topic()!.status === 'OPEN' && (isTopicAuthor() || canModerateGroup())) {
          <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="close()">
            Fechar tópico
          </button>
        }
      </div>

      @if (editingTopic()) {
        <form (ngSubmit)="saveTopic()" aria-label="Editar tópico">
          <label>
            Título
            <input
              class="field-input"
              name="editTitle"
              [(ngModel)]="editTitle"
              maxlength="200"
              required
            />
          </label>
          <label>
            Conteúdo
            <textarea
              class="field-textarea"
              name="editContent"
              [(ngModel)]="editContent"
              maxlength="10000"
              rows="5"
              required
            ></textarea>
          </label>
          <button type="submit" class="btn btn-primary" [disabled]="busy()">Salvar tópico</button>
          <button type="button" class="btn btn-ghost" (click)="editingTopic.set(false)">
            Cancelar
          </button>
        </form>
      }

      <h2>Respostas</h2>
      @if (replies().length === 0) {
        <p>Nenhuma resposta ainda.</p>
      } @else {
        <ul class="replies">
          @for (reply of replies(); track reply.id) {
            <li [class.accepted]="topic()!.acceptedReplyId === reply.id">
              @if (topic()!.acceptedReplyId === reply.id) {
                <p><strong>Solução aceita</strong></p>
              }
              <p class="muted">
                <a [routerLink]="['/usuarios', reply.authorId]">Autor da resposta</a> ·
                {{ formatDateTime(reply.createdAt) }}
              </p>
              @if (editingReplyId() === reply.id) {
                <form (ngSubmit)="saveReply(reply)" aria-label="Editar resposta">
                  <label>
                    Resposta
                    <textarea
                      class="field-textarea"
                      name="editReply"
                      [(ngModel)]="editReplyContent"
                      maxlength="10000"
                      rows="4"
                      required
                    ></textarea>
                  </label>
                  <button type="submit" class="btn btn-primary" [disabled]="busy()">
                    Salvar resposta
                  </button>
                  <button type="button" class="btn btn-ghost" (click)="editingReplyId.set(null)">
                    Cancelar
                  </button>
                </form>
              } @else {
                <app-safe-markdown [content]="reply.content" />
              }
              <div class="actions">
                @if (isTopicAuthor() || canModerateGroup()) {
                  @if (topic()!.acceptedReplyId === reply.id) {
                    <button
                      type="button"
                      class="btn btn-ghost"
                      [disabled]="busy()"
                      (click)="setAccepted(null)"
                    >
                      Desmarcar solução
                    </button>
                  } @else {
                    <button
                      type="button"
                      class="btn btn-secondary"
                      [disabled]="busy()"
                      (click)="setAccepted(reply.id)"
                    >
                      Marcar como solução
                    </button>
                  }
                }
                @if (reply.authorId === session.user()?.id) {
                  <button type="button" class="btn btn-ghost" (click)="startEditReply(reply)">
                    Editar resposta
                  </button>
                  <button
                    type="button"
                    class="btn btn-ghost"
                    [disabled]="busy()"
                    (click)="removeReply(reply)"
                  >
                    Remover resposta
                  </button>
                } @else {
                  <app-report-button targetType="REPLY" [targetId]="reply.id" />
                }
              </div>
            </li>
          }
        </ul>
        @if (nextCursor()) {
          <button type="button" class="btn btn-secondary" (click)="loadMoreReplies()">
            Carregar mais respostas
          </button>
        }
      }

      @if (topic()!.status === 'OPEN') {
        <form (ngSubmit)="createReply()" aria-label="Responder ao tópico">
          <label>
            Sua resposta
            <textarea
              class="field-textarea"
              name="newReply"
              [(ngModel)]="newReply"
              maxlength="10000"
              rows="4"
              required
            ></textarea>
          </label>
          <button type="submit" class="btn btn-primary" [disabled]="busy()">Responder</button>
        </form>
      } @else {
        <p>Tópico fechado: novas respostas não são aceitas.</p>
      }
    }
  `,
  styles: `
    form {
      display: grid;
      gap: 0.75rem;
      margin: 1rem 0;
      max-width: 40rem;
    }
    .replies {
      list-style: none;
      padding-left: 0;
    }
    .replies > li {
      padding: 1rem;
      margin-bottom: 1rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
    }
    .replies > li.accepted {
      border-color: var(--color-success);
      background: var(--color-success-bg);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: center;
    }
    .muted {
      color: var(--color-text-muted);
    }
    .notice-error {
      color: var(--color-danger);
    }
  `,
})
export class TopicPageComponent implements OnInit {
  protected readonly formatDateTime = formatDateTimePtBr;
  private readonly api = inject(CommunityApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  readonly session = inject(SessionService);

  readonly topic = signal<Topic | null>(null);
  readonly replies = signal<readonly Reply[]>([]);
  readonly nextCursor = signal<string | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly notFound = signal(false);
  readonly error = signal<string | null>(null);
  readonly editingTopic = signal(false);
  readonly editingReplyId = signal<string | null>(null);
  private readonly groupRole = signal<string | null>(null);
  editTitle = '';
  editContent = '';
  editReplyContent = '';
  newReply = '';

  private get topicId(): string {
    return this.route.snapshot.paramMap.get('topicId') ?? '';
  }

  isTopicAuthor(): boolean {
    return this.topic()?.authorId === this.session.user()?.id;
  }

  canModerateGroup(): boolean {
    return this.groupRole() === 'OWNER' || this.groupRole() === 'MODERATOR';
  }

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.notFound.set(false);
    try {
      const topic = await firstValueFrom(this.api.getTopic(this.topicId));
      this.topic.set(topic);
      const [page, group] = await Promise.all([
        firstValueFrom(this.api.listReplies(this.topicId)),
        firstValueFrom(this.api.getGroup(topic.groupId)).catch(() => null),
      ]);
      this.replies.set(page.items);
      this.nextCursor.set(page.nextCursor);
      this.groupRole.set(group?.myRole ?? null);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 404) {
        this.notFound.set(true);
      } else {
        this.error.set(problemMessage(error));
      }
    } finally {
      this.loading.set(false);
    }
  }

  async loadMoreReplies(): Promise<void> {
    try {
      const page = await firstValueFrom(this.api.listReplies(this.topicId, this.nextCursor()));
      this.replies.update((current) => mergeById(current, page.items));
      this.nextCursor.set(page.nextCursor);
    } catch (error) {
      this.error.set(problemMessage(error));
    }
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

  startEditTopic(): void {
    this.editTitle = this.topic()?.title ?? '';
    this.editContent = this.topic()?.content ?? '';
    this.editingTopic.set(true);
  }

  saveTopic(): Promise<void> {
    return this.run(async () => {
      this.topic.set(
        await firstValueFrom(
          this.api.updateTopic(this.topicId, this.editTitle.trim(), this.editContent.trim()),
        ),
      );
      this.editingTopic.set(false);
    });
  }

  removeTopic(): Promise<void> {
    return this.run(async () => {
      const groupId = this.topic()?.groupId;
      await firstValueFrom(this.api.deleteTopic(this.topicId));
      this.toast.success('Tópico removido.');
      await this.router.navigate(groupId ? ['/app/grupos', groupId] : ['/app/grupos']);
    });
  }

  close(): Promise<void> {
    return this.run(async () => {
      this.topic.set(await firstValueFrom(this.api.closeTopic(this.topicId)));
      this.toast.success('Tópico fechado.');
    });
  }

  setAccepted(replyId: string | null): Promise<void> {
    return this.run(async () => {
      this.topic.set(await firstValueFrom(this.api.setAcceptedReply(this.topicId, replyId)));
    });
  }

  createReply(): Promise<void> {
    return this.run(async () => {
      const reply = await firstValueFrom(this.api.createReply(this.topicId, this.newReply.trim()));
      this.replies.update((current) => mergeById(current, [reply]));
      this.newReply = '';
    });
  }

  startEditReply(reply: Reply): void {
    this.editReplyContent = reply.content;
    this.editingReplyId.set(reply.id);
  }

  saveReply(reply: Reply): Promise<void> {
    return this.run(async () => {
      const updated = await firstValueFrom(
        this.api.updateReply(this.topicId, reply.id, this.editReplyContent.trim()),
      );
      this.replies.update((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      this.editingReplyId.set(null);
    });
  }

  removeReply(reply: Reply): Promise<void> {
    return this.run(async () => {
      await firstValueFrom(this.api.deleteReply(this.topicId, reply.id));
      this.replies.update((current) => current.filter((item) => item.id !== reply.id));
    });
  }
}
