import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { friendlyProblemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { formatDateTimePtBr } from '../../shared/format-date';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { COMMON_TIMEZONES, isValidTimezone } from '../themes/data-access/theme-contract';
import {
  CATEGORY_LABELS,
  FORCED_CATEGORIES,
  NOTIFICATION_CATEGORIES,
  type AppNotification,
  type DigestFrequency,
  type NotificationCategory,
  type NotificationPreference,
} from './data-access/notification.models';
import { NotificationsApiService } from './data-access/notifications-api.service';

interface CategoryForm {
  category: NotificationCategory;
  inAppEnabled: boolean;
  emailEnabled: boolean;
  forced: boolean;
}

/** Central de notificações (C06): cursor, filtro, leitura e preferências. */
@Component({
  selector: 'app-notifications-page',
  imports: [FormsModule, RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Notificações</h1>
    <p class="muted">
      Avisos da sua conta, da comunidade e dos seus estudos.
      @if (unreadCount() > 0) {
        Você tem <strong>{{ unreadCount() }}</strong>
        {{ unreadCount() === 1 ? 'notificação não lida' : 'notificações não lidas' }}.
      }
    </p>

    <div class="toolbar" role="group" aria-label="Filtro de notificações">
      <button
        type="button"
        class="btn"
        [class.btn-primary]="!unreadOnly()"
        [class.btn-secondary]="unreadOnly()"
        [attr.aria-pressed]="!unreadOnly()"
        (click)="setFilter(false)"
      >
        Todas
      </button>
      <button
        type="button"
        class="btn"
        [class.btn-primary]="unreadOnly()"
        [class.btn-secondary]="!unreadOnly()"
        [attr.aria-pressed]="unreadOnly()"
        (click)="setFilter(true)"
      >
        Não lidas
      </button>
      <button
        type="button"
        class="btn btn-secondary"
        [disabled]="busy() || unreadCount() === 0"
        (click)="markAllRead()"
      >
        Marcar todas como lidas
      </button>
    </div>

    @if (loading()) {
      <app-skeleton [lines]="5" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
    } @else if (items().length === 0) {
      <div class="card empty">
        <h2>Nenhuma notificação por aqui</h2>
        <p class="muted">
          {{
            unreadOnly()
              ? 'Você leu tudo. Novas atividades aparecem nesta lista.'
              : 'Quando algo acontecer nos seus cursos e na comunidade, avisamos aqui.'
          }}
        </p>
      </div>
    } @else {
      <ul class="notification-list">
        @for (item of items(); track item.id) {
          <li class="card notification" [class.unread]="!item.read">
            <div class="notification-head">
              <span class="badge" [class.badge-accent]="!item.read">
                {{ categoryLabel(item.category) }}
              </span>
              @if (!item.read) {
                <span class="badge badge-accent">Não lida</span>
              }
              <time class="muted">{{ formatDateTime(item.createdAt) }}</time>
            </div>
            <h2>{{ item.title }}</h2>
            <p>{{ item.body }}</p>
            @if (item.aggregateCount > 1) {
              <p class="muted">Agrupado de {{ item.aggregateCount }} atividades.</p>
            }
            @if (!item.read) {
              <button
                type="button"
                class="btn btn-secondary"
                [disabled]="busy()"
                (click)="markRead(item)"
              >
                Marcar como lida
              </button>
            }
          </li>
        }
      </ul>
      @if (nextCursor()) {
        <button
          type="button"
          class="btn btn-secondary load-more"
          [disabled]="loadingMore()"
          (click)="loadMore()"
        >
          {{ loadingMore() ? 'Carregando…' : 'Carregar mais' }}
        </button>
      }
    }

    <section class="card preferences" aria-labelledby="pref-notificacoes">
      <h2 id="pref-notificacoes">Preferências de notificação</h2>
      @if (prefsLoading()) {
        <app-skeleton [lines]="3" />
      } @else if (prefsError()) {
        <p class="notice notice-error" role="alert">{{ prefsError() }}</p>
        <button type="button" class="btn btn-secondary" (click)="loadPreferences()">
          Tentar novamente
        </button>
      } @else {
        <form (ngSubmit)="savePreferences()">
          <label class="check">
            <input type="checkbox" name="emailEnabled" [(ngModel)]="emailEnabled" />
            Receber notificações por e-mail
          </label>
          <div class="form-grid">
            <label>
              Resumo por e-mail (digest)
              <select class="field-select" name="digestFrequency" [(ngModel)]="digestFrequency">
                <option value="NONE">Sem resumo — e-mails individuais</option>
                <option value="DAILY">Diário, às 08:00</option>
                <option value="WEEKLY">Semanal, às 08:00</option>
              </select>
            </label>
            <label>
              Fuso horário (IANA)
              <input
                class="field-input"
                name="timezone"
                [(ngModel)]="timezone"
                list="fusos-notificacao"
                required
                [attr.aria-invalid]="timezoneInvalid() ? 'true' : null"
              />
              <datalist id="fusos-notificacao">
                @for (tz of timezones; track tz) {
                  <option [value]="tz"></option>
                }
              </datalist>
            </label>
          </div>
          @if (timezoneInvalid()) {
            <p class="notice notice-error" role="alert">
              Fuso horário inválido. Use um nome IANA, como America/Sao_Paulo.
            </p>
          }
          <fieldset>
            <legend>Categorias</legend>
            <p class="muted">
              Sistema e moderação ficam sempre ativas no aplicativo, por segurança da conta.
            </p>
            <div class="category-grid">
              @for (row of categories; track row.category) {
                <div class="category-row">
                  <strong>{{ categoryLabel(row.category) }}</strong>
                  <label class="check">
                    <input
                      type="checkbox"
                      [name]="'inapp-' + row.category"
                      [(ngModel)]="row.inAppEnabled"
                      [disabled]="row.forced"
                    />
                    No aplicativo
                    @if (row.forced) {
                      <span class="muted">(sempre ativa)</span>
                    }
                  </label>
                  <label class="check">
                    <input
                      type="checkbox"
                      [name]="'email-' + row.category"
                      [(ngModel)]="row.emailEnabled"
                    />
                    Por e-mail
                  </label>
                </div>
              }
            </div>
          </fieldset>
          <button type="submit" class="btn btn-primary" [disabled]="busy() || timezoneInvalid()">
            Salvar preferências
          </button>
          <p class="muted">
            Aparência, tema sazonal e movimento ficam em
            <a routerLink="/app/aparencia">Aparência e preferências</a>.
          </p>
        </form>
      }
    </section>
  `,
  styles: `
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin-bottom: var(--space-4);
    }
    .notification-list {
      display: grid;
      gap: var(--space-3);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .notification h2 {
      margin: var(--space-2) 0 var(--space-1);
      font-size: 1.1rem;
    }
    .notification.unread {
      border-color: var(--color-primary);
    }
    .notification-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
    }
    .notification-head time {
      margin-left: auto;
    }
    .load-more {
      margin-top: var(--space-4);
    }
    .empty {
      text-align: center;
    }
    .preferences {
      margin-top: var(--space-6);
    }
    .preferences form {
      display: grid;
      gap: var(--space-4);
    }
    .form-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr));
      gap: var(--space-4);
    }
    .form-grid label {
      display: grid;
      gap: var(--space-1);
    }
    fieldset {
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: var(--space-4);
    }
    .category-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(15rem, 100%), 1fr));
      gap: var(--space-3);
    }
    .category-row {
      display: grid;
      gap: var(--space-1);
      padding: var(--space-3);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
    }
    .check {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      font-weight: 500;
    }
  `,
})
export class NotificationsPageComponent implements OnInit {
  protected readonly formatDateTime = formatDateTimePtBr;
  protected readonly timezones = COMMON_TIMEZONES;
  private readonly api = inject(NotificationsApiService);
  private readonly toast = inject(ToastService);

  readonly items = signal<readonly AppNotification[]>([]);
  readonly nextCursor = signal<string | null>(null);
  readonly unreadCount = signal(0);
  readonly unreadOnly = signal(false);
  readonly loading = signal(true);
  readonly loadingMore = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly prefsLoading = signal(true);
  readonly prefsError = signal<string | null>(null);

  emailEnabled = false;
  digestFrequency: DigestFrequency = 'NONE';
  timezone = 'America/Sao_Paulo';
  categories: CategoryForm[] = NOTIFICATION_CATEGORIES.map((category) => ({
    category,
    inAppEnabled: true,
    emailEnabled: false,
    forced: FORCED_CATEGORIES.has(category),
  }));

  ngOnInit(): void {
    void this.load();
    void this.loadPreferences();
  }

  categoryLabel(category: NotificationCategory): string {
    return CATEGORY_LABELS[category] ?? category;
  }

  timezoneInvalid(): boolean {
    return !isValidTimezone(this.timezone.trim());
  }

  setFilter(unreadOnly: boolean): void {
    if (this.unreadOnly() === unreadOnly) return;
    this.unreadOnly.set(unreadOnly);
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const page = await firstValueFrom(this.api.list(this.unreadOnly()));
      this.items.set(page.items);
      this.nextCursor.set(page.nextCursor);
      this.unreadCount.set(page.unreadCount);
    } catch (error) {
      this.error.set(friendlyProblemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async loadMore(): Promise<void> {
    const cursor = this.nextCursor();
    if (!cursor || this.loadingMore()) return;
    this.loadingMore.set(true);
    try {
      const page = await firstValueFrom(this.api.list(this.unreadOnly(), cursor));
      const known = new Set(this.items().map((item) => item.id));
      this.items.set([...this.items(), ...page.items.filter((item) => !known.has(item.id))]);
      this.nextCursor.set(page.nextCursor);
      this.unreadCount.set(page.unreadCount);
    } catch (error) {
      this.toast.error(friendlyProblemMessage(error));
    } finally {
      this.loadingMore.set(false);
    }
  }

  async markRead(item: AppNotification): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.markRead(item.id));
      const now = new Date().toISOString();
      this.items.set(
        this.unreadOnly()
          ? this.items().filter((entry) => entry.id !== item.id)
          : this.items().map((entry) =>
              entry.id === item.id ? { ...entry, read: true, readAt: now } : entry,
            ),
      );
      this.unreadCount.set(Math.max(0, this.unreadCount() - 1));
    } catch (error) {
      this.toast.error(friendlyProblemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  async markAllRead(): Promise<void> {
    this.busy.set(true);
    try {
      const result = await firstValueFrom(this.api.markAllRead());
      const now = new Date().toISOString();
      this.items.set(
        this.unreadOnly()
          ? []
          : this.items().map((entry) => ({ ...entry, read: true, readAt: entry.readAt ?? now })),
      );
      this.unreadCount.set(0);
      this.toast.success(
        result.markedRead === 1
          ? '1 notificação marcada como lida.'
          : `${result.markedRead} notificações marcadas como lidas.`,
      );
    } catch (error) {
      this.toast.error(friendlyProblemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  async loadPreferences(): Promise<void> {
    this.prefsLoading.set(true);
    this.prefsError.set(null);
    try {
      this.applyPreferences(await firstValueFrom(this.api.preferences()));
    } catch (error) {
      this.prefsError.set(friendlyProblemMessage(error));
    } finally {
      this.prefsLoading.set(false);
    }
  }

  async savePreferences(): Promise<void> {
    if (this.timezoneInvalid()) return;
    this.busy.set(true);
    const preference: NotificationPreference = {
      emailEnabled: this.emailEnabled,
      digestFrequency: this.digestFrequency,
      timezone: this.timezone.trim(),
      categories: this.categories.map((row) => ({
        category: row.category,
        inAppEnabled: row.forced ? true : row.inAppEnabled,
        emailEnabled: row.emailEnabled,
      })),
    };
    try {
      this.applyPreferences(await firstValueFrom(this.api.updatePreferences(preference)));
      this.toast.success('Preferências de notificação salvas.');
    } catch (error) {
      this.toast.error(friendlyProblemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  private applyPreferences(preference: NotificationPreference): void {
    this.emailEnabled = preference.emailEnabled;
    this.digestFrequency = preference.digestFrequency;
    this.timezone = preference.timezone;
    const byCategory = new Map(preference.categories.map((row) => [row.category, row]));
    this.categories = NOTIFICATION_CATEGORIES.map((category) => {
      const saved = byCategory.get(category);
      const forced = FORCED_CATEGORIES.has(category);
      return {
        category,
        inAppEnabled: forced ? true : (saved?.inAppEnabled ?? true),
        emailEnabled: saved?.emailEnabled ?? false,
        forced,
      };
    });
  }
}
