import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { CommunityApiService } from '../community/data-access/community-api.service';
import type { GroupVisibility, StudyGroup, Topic } from '../community/data-access/community.models';

/** Grupos de estudo (C04): públicos e os meus; busca de grupos e tópicos. */
@Component({
  selector: 'app-groups-page',
  imports: [FormsModule, RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Grupos de estudo</h1>
    @if (error()) {
      <p class="notice-error" role="alert">{{ error() }}</p>
    }

    <form (ngSubmit)="search()" aria-label="Buscar grupos e tópicos">
      <label>
        Buscar
        <input class="field-input" name="query" [(ngModel)]="query" maxlength="120" />
      </label>
      <button type="submit" class="btn btn-secondary">Buscar</button>
      @if (searched()) {
        <button type="button" class="btn btn-ghost" (click)="clearSearch()">Limpar busca</button>
      }
    </form>

    @if (searched()) {
      <h2>Tópicos encontrados</h2>
      @if (topics().length === 0) {
        <p>Nenhum tópico visível para a busca.</p>
      } @else {
        <ul>
          @for (topic of topics(); track topic.id) {
            <li>
              <a [routerLink]="['/app/topicos', topic.id]">{{ topic.title }}</a>
            </li>
          }
        </ul>
      }
    }

    <h2>{{ searched() ? 'Grupos encontrados' : 'Grupos públicos e meus grupos' }}</h2>
    @if (loading()) {
      <app-skeleton [lines]="4" />
    } @else if (groups().length === 0) {
      <p>Nenhum grupo visível.</p>
    } @else {
      <ul class="groups">
        @for (group of groups(); track group.id) {
          <li>
            <h3>
              <a [routerLink]="['/app/grupos', group.id]">{{ group.name }}</a>
            </h3>
            @if (group.description) {
              <p>{{ group.description }}</p>
            }
            <p class="muted">
              {{ group.visibility === 'PUBLIC' ? 'Público' : 'Privado' }} ·
              {{ group.membersCount }} membros
              @if (group.myRole) {
                · seu papel: {{ roleLabel(group.myRole) }}
              }
            </p>
          </li>
        }
      </ul>
    }

    <form (ngSubmit)="createGroup()" aria-label="Criar grupo">
      <h2>Criar grupo</h2>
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
          <option value="PRIVATE">Privado (só membros veem)</option>
        </select>
      </label>
      <button type="submit" class="btn btn-primary" [disabled]="busy()">Criar grupo</button>
    </form>
  `,
  styles: `
    form {
      display: grid;
      gap: 0.75rem;
      margin-bottom: 1.5rem;
      max-width: 36rem;
    }
    .groups {
      list-style: none;
      padding-left: 0;
    }
    .muted {
      color: var(--color-text-muted);
    }
    .notice-error {
      color: var(--color-danger);
    }
  `,
})
export class GroupsPageComponent implements OnInit {
  private readonly api = inject(CommunityApiService);
  private readonly toast = inject(ToastService);

  readonly groups = signal<readonly StudyGroup[]>([]);
  readonly topics = signal<readonly Topic[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly searched = signal(false);
  readonly error = signal<string | null>(null);
  query = '';
  name = '';
  description = '';
  visibility: GroupVisibility = 'PUBLIC';

  ngOnInit(): void {
    void this.load();
  }

  roleLabel(role: NonNullable<StudyGroup['myRole']>): string {
    return { OWNER: 'dono', MODERATOR: 'moderador', MEMBER: 'membro' }[role];
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.groups.set(await firstValueFrom(this.api.listGroups()));
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async search(): Promise<void> {
    const query = this.query.trim();
    if (!query) {
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    try {
      const [groups, topics] = await Promise.all([
        firstValueFrom(this.api.searchGroups(query)),
        firstValueFrom(this.api.searchTopics(query)),
      ]);
      this.groups.set(groups);
      this.topics.set(topics);
      this.searched.set(true);
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  clearSearch(): Promise<void> {
    this.query = '';
    this.topics.set([]);
    this.searched.set(false);
    return this.load();
  }

  async createGroup(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const group = await firstValueFrom(
        this.api.createGroup({
          name: this.name.trim(),
          description: this.description.trim() || undefined,
          visibility: this.visibility,
        }),
      );
      this.groups.update((current) => [group, ...current]);
      this.name = '';
      this.description = '';
      this.toast.success('Grupo criado.');
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
