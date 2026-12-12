import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { SafeMarkdownComponent } from '../community/components/safe-markdown.component';
import { CommunityApiService } from '../community/data-access/community-api.service';
import {
  mergeById,
  type GroupMember,
  type GroupVisibility,
  type StudyGroup,
  type Topic,
} from '../community/data-access/community.models';

/** Detalhe do grupo (C04). Grupo privado responde 404 para não-membro. */
@Component({
  selector: 'app-group-detail-page',
  imports: [FormsModule, RouterLink, SafeMarkdownComponent, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p><a routerLink="/app/grupos">← Grupos de estudo</a></p>
    @if (loading()) {
      <app-skeleton [lines]="5" />
    } @else if (notFound()) {
      <h1>Grupo não encontrado</h1>
      <p>
        O grupo não existe ou é privado e você não é membro. Grupos privados não são revelados a
        quem está fora.
      </p>
    } @else if (error() && !group()) {
      <p class="notice-error" role="alert">{{ error() }}</p>
      <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
    } @else if (group()) {
      <h1>{{ group()!.name }}</h1>
      @if (group()!.description) {
        <app-safe-markdown [content]="group()!.description!" />
      }
      <p class="muted">
        {{ group()!.visibility === 'PUBLIC' ? 'Público' : 'Privado' }} ·
        {{ group()!.membersCount }} membros
      </p>
      @if (error()) {
        <p class="notice-error" role="alert">{{ error() }}</p>
      }

      <div class="actions">
        @if (!group()!.myRole) {
          <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="join()">
            Entrar no grupo
          </button>
        } @else if (group()!.myRole !== 'OWNER') {
          <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="leave()">
            Sair do grupo
          </button>
        }
      </div>

      @if (group()!.myRole === 'OWNER') {
        <form (ngSubmit)="saveGroup()" aria-label="Editar grupo">
          <h2>Editar grupo</h2>
          <label>
            Nome
            <input class="field-input" name="name" [(ngModel)]="name" maxlength="120" required />
          </label>
          <label>
            Descrição
            <textarea
              class="field-textarea"
              name="description"
              [(ngModel)]="description"
              maxlength="1000"
              rows="3"
            ></textarea>
          </label>
          <label>
            Visibilidade
            <select class="field-select" name="visibility" [(ngModel)]="visibility">
              <option value="PUBLIC">Público</option>
              <option value="PRIVATE">Privado</option>
            </select>
          </label>
          <button type="submit" class="btn btn-secondary" [disabled]="busy()">Salvar grupo</button>
        </form>
      }

      <h2>Membros</h2>
      <ul>
        @for (member of members(); track member.userId) {
          <li>
            <a [routerLink]="['/usuarios', member.userId]">{{ member.userId }}</a> —
            {{ member.role }}
          </li>
        }
      </ul>

      <h2>Tópicos</h2>
      @if (topics().length === 0) {
        <p>Nenhum tópico ainda.</p>
      } @else {
        <ul class="topics">
          @for (topic of topics(); track topic.id) {
            <li>
              <a [routerLink]="['/app/topicos', topic.id]">{{ topic.title }}</a>
              <span class="muted">
                · {{ topic.repliesCount }} respostas ·
                {{ topic.status === 'OPEN' ? 'aberto' : 'fechado' }}
                @if (topic.acceptedReplyId) {
                  · solução aceita
                }
              </span>
            </li>
          }
        </ul>
        @if (nextCursor()) {
          <button type="button" class="btn btn-secondary" (click)="loadMoreTopics()">
            Carregar mais tópicos
          </button>
        }
      }

      @if (group()!.myRole) {
        <form (ngSubmit)="createTopic()" aria-label="Criar tópico">
          <h2>Novo tópico</h2>
          <label>
            Título
            <input
              class="field-input"
              name="topicTitle"
              [(ngModel)]="topicTitle"
              maxlength="200"
              required
            />
          </label>
          <label>
            Conteúdo
            <textarea
              class="field-textarea"
              name="topicContent"
              [(ngModel)]="topicContent"
              maxlength="10000"
              rows="5"
              required
            ></textarea>
          </label>
          <button type="submit" class="btn btn-primary" [disabled]="busy()">Criar tópico</button>
        </form>
      } @else {
        <p>Entre no grupo para criar tópicos e responder.</p>
      }
    }
  `,
  styles: `
    form {
      display: grid;
      gap: 0.75rem;
      margin: 1.5rem 0;
      max-width: 36rem;
    }
    .actions {
      display: flex;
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
export class GroupDetailPageComponent implements OnInit {
  private readonly api = inject(CommunityApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  readonly group = signal<StudyGroup | null>(null);
  readonly members = signal<readonly GroupMember[]>([]);
  readonly topics = signal<readonly Topic[]>([]);
  readonly nextCursor = signal<string | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly notFound = signal(false);
  readonly error = signal<string | null>(null);
  name = '';
  description = '';
  visibility: GroupVisibility = 'PUBLIC';
  topicTitle = '';
  topicContent = '';

  private get groupId(): string {
    return this.route.snapshot.paramMap.get('groupId') ?? '';
  }

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.notFound.set(false);
    try {
      const group = await firstValueFrom(this.api.getGroup(this.groupId));
      this.group.set(group);
      this.name = group.name;
      this.description = group.description ?? '';
      this.visibility = group.visibility;
      const [members, page] = await Promise.all([
        firstValueFrom(this.api.groupMembers(this.groupId)),
        firstValueFrom(this.api.groupTopics(this.groupId)),
      ]);
      this.members.set(members);
      this.topics.set(page.items);
      this.nextCursor.set(page.nextCursor);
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

  async loadMoreTopics(): Promise<void> {
    try {
      const page = await firstValueFrom(this.api.groupTopics(this.groupId, this.nextCursor()));
      this.topics.update((current) => mergeById(current, page.items));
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

  join(): Promise<void> {
    return this.run(async () => {
      this.group.set(await firstValueFrom(this.api.joinGroup(this.groupId)));
      this.toast.success('Você entrou no grupo.');
      await this.load();
    });
  }

  leave(): Promise<void> {
    return this.run(async () => {
      await firstValueFrom(this.api.leaveGroup(this.groupId));
      this.toast.success('Você saiu do grupo.');
      await this.load();
    });
  }

  saveGroup(): Promise<void> {
    return this.run(async () => {
      this.group.set(
        await firstValueFrom(
          this.api.updateGroup(this.groupId, {
            name: this.name.trim(),
            description: this.description.trim() || undefined,
            visibility: this.visibility,
          }),
        ),
      );
      this.toast.success('Grupo atualizado.');
    });
  }

  createTopic(): Promise<void> {
    return this.run(async () => {
      const topic = await firstValueFrom(
        this.api.createTopic(this.groupId, this.topicTitle.trim(), this.topicContent.trim()),
      );
      this.topics.update((current) => mergeById([topic], current));
      this.topicTitle = '';
      this.topicContent = '';
      this.toast.success('Tópico criado.');
    });
  }
}
