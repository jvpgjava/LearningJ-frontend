import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { IdentityApiService } from '../../../core/auth/identity-api.service';
import { THEME_PUBLISH_PERMISSION } from '../../../core/auth/models';
import { friendlyProblemMessage } from '../../../core/http/problem-details';
import { ThemeService } from '../../../core/theme/theme.service';
import { ToastService } from '../../../core/toast/toast.service';
import { formatDateTimePtBr } from '../../../shared/format-date';
import { SkeletonComponent } from '../../../shared/ui/skeleton/skeleton.component';
import {
  COMMON_TIMEZONES,
  JJNEX_DARK_TOKENS,
  JJNEX_LIGHT_TOKENS,
  cloneTokens,
  isValidTimezone,
  parseThemeDocument,
  validateThemeTokens,
} from '../data-access/theme-contract';
import {
  THEME_KIND_LABELS,
  THEME_STATUS_LABELS,
  type ContrastReport,
  type RemoteThemeTokens,
  type ThemeKind,
  type ThemePreview,
  type ThemeSchedule,
  type ThemeSummary,
  type ThemeVersion,
} from '../data-access/theme.models';
import { ThemesApiService } from '../data-access/themes-api.service';
import { TokenEditorComponent } from './token-editor.component';

/** Admin de temas (C08): tokens tipados, preview, versões, agenda, import/export. */
@Component({
  selector: 'app-themes-admin-page',
  imports: [FormsModule, SkeletonComponent, TokenEditorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Temas da plataforma</h1>
    <p class="muted">
      Editor de tokens tipados com preview e contraste WCAG. Nunca CSS, JS, HTML ou URL remota:
      cores #RRGGBB, fonte da allowlist e assets por id interno. O servidor valida de novo em cada
      salvamento.
    </p>
    @if (!canPublish()) {
      <p class="notice notice-warning" role="status">
        Você pode gerenciar temas (theme:manage), mas publicar e fazer rollback exigem theme:publish
        — esses botões ficam desativados.
      </p>
    }

    @if (loading()) {
      <app-skeleton [lines]="5" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
    } @else {
      <section aria-labelledby="lista-temas">
        <h2 id="lista-temas">Temas</h2>
        @if (themes().length === 0) {
          <p class="muted">Nenhum tema criado ainda. O base JJNex embutido continua ativo.</p>
        } @else {
          <ul class="card-grid">
            @for (theme of themes(); track theme.id) {
              <li class="card theme-card" [class.selected]="selected()?.id === theme.id">
                <span class="badge badge-accent">{{ kindLabel(theme.kind) }}</span>
                <span class="badge">{{ statusLabel(theme) }}</span>
                <h3>{{ theme.name }}</h3>
                <p class="muted">
                  {{ theme.slug }} · prioridade {{ theme.priority }} · versão atual
                  {{ theme.currentVersion }} · publicada {{ theme.publishedVersion ?? '—' }}
                </p>
                <button
                  type="button"
                  class="btn btn-secondary"
                  [disabled]="busy()"
                  (click)="select(theme)"
                >
                  {{ selected()?.id === theme.id ? 'Selecionado' : 'Editar' }}
                </button>
              </li>
            }
          </ul>
        }
      </section>

      <section class="card" aria-labelledby="novo-tema">
        <h2 id="novo-tema">Novo tema (rascunho com os tokens do editor abaixo)</h2>
        <form class="form-grid" (ngSubmit)="create()">
          <label>
            Nome
            <input
              class="field-input"
              name="newName"
              [(ngModel)]="newName"
              maxlength="120"
              required
            />
          </label>
          <label>
            Slug
            <input
              class="field-input"
              name="newSlug"
              [(ngModel)]="newSlug"
              pattern="[a-z0-9][a-z0-9-]{1,63}"
              required
              placeholder="ex.: inverno-2026"
            />
          </label>
          <label>
            Tipo
            <select class="field-select" name="newKind" [(ngModel)]="newKind">
              <option value="BASE">Base</option>
              <option value="SEASONAL">Sazonal</option>
              <option value="CAMPAIGN">Campanha</option>
            </select>
          </label>
          <label>
            Prioridade
            <input class="field-input" name="newPriority" type="number" [(ngModel)]="newPriority" />
          </label>
          <button
            type="submit"
            class="btn btn-primary"
            [disabled]="busy() || !newName.trim() || !newSlug.trim()"
          >
            Criar tema
          </button>
        </form>
      </section>

      <section aria-labelledby="editor-tokens">
        <h2 id="editor-tokens">Editor de tokens</h2>
        <p class="muted">
          Começa nos seeds JJNex. Ajuste claro e escuro, confira a prévia local e valide no servidor
          antes de salvar uma nova versão.
        </p>
        <div class="editors">
          <app-token-editor
            title="Tokens claros"
            idPrefix="claro"
            [tokens]="tokensLight()"
            (tokensChange)="tokensLight.set($event)"
          />
          <app-token-editor
            title="Tokens escuros"
            idPrefix="escuro"
            [tokens]="tokensDark()"
            (tokensChange)="tokensDark.set($event)"
          />
        </div>
        @if (localError()) {
          <p class="notice notice-error" role="alert">{{ localError() }}</p>
        }
        <div class="actions">
          <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="preview()">
            Validar e ver contraste no servidor
          </button>
          <button
            type="button"
            class="btn btn-secondary"
            [disabled]="busy()"
            (click)="resetEditors()"
          >
            Restaurar seeds JJNex
          </button>
        </div>
        @if (serverPreview(); as previewResult) {
          <div class="card preview-result" role="status">
            <h3>Preview do servidor</h3>
            @if (previewResult.contrastLight) {
              <p>Claro: {{ contrastText(previewResult.contrastLight) }}</p>
            }
            @if (previewResult.contrastDark) {
              <p>Escuro: {{ contrastText(previewResult.contrastDark) }}</p>
            }
            <p class="muted">Tokens aceitos pelo servidor (nada foi salvo ainda).</p>
          </div>
        }
      </section>

      @if (selected(); as theme) {
        <section class="card" aria-labelledby="tema-selecionado">
          <h2 id="tema-selecionado">{{ theme.name }} — {{ theme.slug }}</h2>
          <form class="form-grid" (ngSubmit)="updateMeta()">
            <label>
              Nome
              <input class="field-input" name="editName" [(ngModel)]="editName" maxlength="120" />
            </label>
            <label>
              Tipo
              <select class="field-select" name="editKind" [(ngModel)]="editKind">
                <option value="BASE">Base</option>
                <option value="SEASONAL">Sazonal</option>
                <option value="CAMPAIGN">Campanha</option>
              </select>
            </label>
            <label>
              Prioridade
              <input
                class="field-input"
                name="editPriority"
                type="number"
                [(ngModel)]="editPriority"
              />
            </label>
            <button type="submit" class="btn btn-secondary" [disabled]="busy()">
              Salvar nome/tipo/prioridade
            </button>
          </form>

          <label class="note-field">
            Nota da nova versão (opcional)
            <input class="field-input" name="changeNote" [(ngModel)]="changeNote" maxlength="500" />
          </label>
          <div class="actions">
            <button
              type="button"
              class="btn btn-primary"
              [disabled]="busy()"
              (click)="saveVersion()"
            >
              Salvar nova versão dos tokens
            </button>
            <button
              type="button"
              class="btn btn-secondary"
              [disabled]="busy() || !canPublish()"
              (click)="publish()"
            >
              Publicar versão atual
            </button>
            <button type="button" class="btn btn-ghost" [disabled]="busy()" (click)="archive()">
              Arquivar tema
            </button>
            <button
              type="button"
              class="btn btn-secondary"
              [disabled]="busy()"
              (click)="exportTheme()"
            >
              Exportar JSON
            </button>
          </div>

          <h3>Versões</h3>
          @if (versions().length === 0) {
            <p class="muted">Nenhuma versão listada.</p>
          } @else {
            <ul class="version-list">
              @for (version of versions(); track version.version) {
                <li>
                  <strong>Versão {{ version.version }}</strong>
                  @if (theme.publishedVersion === version.version) {
                    <span class="badge badge-accent">Publicada</span>
                  }
                  <span class="muted">
                    {{ formatDateTime(version.createdAt) }}
                    @if (version.changeNote) {
                      · {{ version.changeNote }}
                    }
                  </span>
                  <span class="actions inline">
                    <button
                      type="button"
                      class="btn btn-secondary"
                      [disabled]="busy() || !canPublish()"
                      (click)="publish(version.version)"
                    >
                      Publicar v{{ version.version }}
                    </button>
                    <button
                      type="button"
                      class="btn btn-ghost"
                      [disabled]="busy() || !canPublish()"
                      (click)="rollback(version.version)"
                    >
                      Rollback para v{{ version.version }}
                    </button>
                  </span>
                </li>
              }
            </ul>
          }

          <h3>Agendamento (janela em UTC)</h3>
          <p class="muted">
            Informe início e fim; eles são convertidos para UTC. O fuso de exibição é só para
            mostrar a agenda às pessoas.
          </p>
          <form class="form-grid" (ngSubmit)="createSchedule()">
            <label>
              Início
              <input
                class="field-input"
                name="scheduleStart"
                type="datetime-local"
                [(ngModel)]="scheduleStart"
                required
              />
            </label>
            <label>
              Fim
              <input
                class="field-input"
                name="scheduleEnd"
                type="datetime-local"
                [(ngModel)]="scheduleEnd"
                required
              />
            </label>
            <label>
              Fuso de exibição (IANA)
              <input
                class="field-input"
                name="scheduleTimezone"
                [(ngModel)]="scheduleTimezone"
                list="fusos-tema"
                required
              />
              <datalist id="fusos-tema">
                @for (tz of timezones; track tz) {
                  <option [value]="tz"></option>
                }
              </datalist>
            </label>
            <label>
              Prioridade da agenda
              <input
                class="field-input"
                name="schedulePriority"
                type="number"
                [(ngModel)]="schedulePriority"
              />
            </label>
            <button
              type="submit"
              class="btn btn-primary"
              [disabled]="busy() || !scheduleStart || !scheduleEnd"
            >
              Agendar
            </button>
          </form>
          @if (schedules().length === 0) {
            <p class="muted">Nenhuma agenda para este tema.</p>
          } @else {
            <ul class="version-list">
              @for (schedule of schedules(); track schedule.id) {
                <li>
                  <strong>{{ schedule.active ? 'Ativa agora' : 'Agendada' }}</strong>
                  <span>
                    {{ formatDateTime(schedule.startsAt) }} →
                    {{ formatDateTime(schedule.endsAt) }} (UTC: {{ schedule.startsAt }} →
                    {{ schedule.endsAt }}) · exibição {{ schedule.displayTimezone }} · prioridade
                    {{ schedule.priority }}
                  </span>
                  <button
                    type="button"
                    class="btn btn-ghost"
                    [disabled]="busy()"
                    (click)="deleteSchedule(schedule)"
                  >
                    Cancelar agenda
                  </button>
                </li>
              }
            </ul>
          }
        </section>
      }

      <section class="card" aria-labelledby="import-export">
        <h2 id="import-export">Importar / exportar JSON</h2>
        <p class="muted">
          Documento schemaVersion 1 com slug, name, kind, priority e tokensLight/tokensDark. Campos
          desconhecidos, fonte fora da allowlist, URL ou contraste insuficiente são rejeitados aqui
          e no servidor.
        </p>
        <label class="note-field">
          Documento JSON
          <textarea
            class="field-textarea json"
            name="themeJson"
            [(ngModel)]="themeJson"
            rows="10"
            spellcheck="false"
            placeholder='{"schemaVersion":1,"slug":"meu-tema","name":"Meu tema","kind":"SEASONAL","priority":0,"tokensLight":null,"tokensDark":{...}}'
          ></textarea>
        </label>
        @if (importError()) {
          <p class="notice notice-error" role="alert">{{ importError() }}</p>
        }
        <div class="actions">
          <button
            type="button"
            class="btn btn-primary"
            [disabled]="busy() || !themeJson.trim()"
            (click)="importTheme()"
          >
            Importar como rascunho
          </button>
          <button
            type="button"
            class="btn btn-secondary"
            [disabled]="!themeJson.trim()"
            (click)="downloadJson()"
          >
            Baixar JSON
          </button>
          <label class="btn btn-secondary file-label">
            Ler arquivo .json
            <input type="file" accept=".json,application/json" (change)="readFile($event)" hidden />
          </label>
        </div>
      </section>
    }
  `,
  styles: `
    section {
      margin-bottom: var(--space-6);
    }
    .theme-card.selected {
      border-color: var(--color-primary);
    }
    .theme-card h3 {
      margin-top: var(--space-2);
    }
    .form-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(13rem, 100%), 1fr));
      gap: var(--space-3);
      align-items: end;
    }
    .form-grid label,
    .note-field {
      display: grid;
      gap: var(--space-1);
    }
    .note-field {
      margin-top: var(--space-4);
    }
    .editors {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(26rem, 100%), 1fr));
      gap: var(--space-4);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin-top: var(--space-4);
    }
    .actions.inline {
      margin-top: 0;
    }
    .version-list {
      display: grid;
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .version-list li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
      padding: var(--space-3);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
    }
    .json {
      font-family: var(--font-mono);
      font-size: 0.85rem;
    }
    .file-label {
      cursor: pointer;
    }
    .preview-result {
      margin-top: var(--space-4);
    }
  `,
})
export class ThemesAdminPageComponent implements OnInit {
  protected readonly formatDateTime = formatDateTimePtBr;
  protected readonly timezones = COMMON_TIMEZONES;
  private readonly api = inject(ThemesApiService);
  private readonly identity = inject(IdentityApiService);
  private readonly themeService = inject(ThemeService);
  private readonly toast = inject(ToastService);

  readonly themes = signal<readonly ThemeSummary[]>([]);
  readonly selected = signal<ThemeSummary | null>(null);
  readonly versions = signal<readonly ThemeVersion[]>([]);
  readonly schedules = signal<readonly ThemeSchedule[]>([]);
  readonly tokensLight = signal<RemoteThemeTokens>(cloneTokens(JJNEX_LIGHT_TOKENS));
  readonly tokensDark = signal<RemoteThemeTokens>(cloneTokens(JJNEX_DARK_TOKENS));
  readonly serverPreview = signal<ThemePreview | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly localError = signal<string | null>(null);
  readonly importError = signal<string | null>(null);

  newName = '';
  newSlug = '';
  newKind: ThemeKind = 'SEASONAL';
  newPriority = 0;
  editName = '';
  editKind: ThemeKind = 'BASE';
  editPriority = 0;
  changeNote = '';
  scheduleStart = '';
  scheduleEnd = '';
  scheduleTimezone = 'America/Sao_Paulo';
  schedulePriority = 0;
  themeJson = '';

  ngOnInit(): void {
    void this.load();
  }

  canPublish(): boolean {
    return this.identity.hasPermission(THEME_PUBLISH_PERMISSION);
  }

  kindLabel(kind: ThemeKind): string {
    return THEME_KIND_LABELS[kind];
  }

  statusLabel(theme: ThemeSummary): string {
    return THEME_STATUS_LABELS[theme.status];
  }

  contrastText(report: ContrastReport): string {
    const ratio = (value: number) => `${value.toFixed(2).replace('.', ',')}:1`;
    return (
      `texto ${ratio(report.textOnBackground)}, secundário ${ratio(report.mutedOnBackground)}, ` +
      `sobre primária ${ratio(report.onPrimaryOnPrimary)}, primária ${ratio(report.primaryOnBackground)}, ` +
      `destaque ${ratio(report.accentOnBackground)}`
    );
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.themes.set(await firstValueFrom(this.api.adminList()));
      const current = this.selected();
      if (current) {
        const refreshed = this.themes().find((theme) => theme.id === current.id);
        if (refreshed) this.selected.set(refreshed);
      }
    } catch (error) {
      this.error.set(friendlyProblemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async select(theme: ThemeSummary): Promise<void> {
    this.selected.set(theme);
    this.editName = theme.name;
    this.editKind = theme.kind;
    this.editPriority = theme.priority;
    await this.loadDetails(theme.id);
  }

  private async loadDetails(id: string): Promise<void> {
    try {
      const [versions, schedules] = await Promise.all([
        firstValueFrom(this.api.adminVersions(id)),
        firstValueFrom(this.api.adminSchedules(id)),
      ]);
      this.versions.set(versions);
      this.schedules.set(schedules);
    } catch (error) {
      this.toast.error(friendlyProblemMessage(error));
    }
  }

  private validEditorTokens(): { light: RemoteThemeTokens; dark: RemoteThemeTokens } | null {
    const light = validateThemeTokens(this.tokensLight());
    const dark = validateThemeTokens(this.tokensDark());
    if (!light || !dark) {
      this.localError.set(
        'Tokens inválidos no editor: confira cores #RRGGBB, fonte da allowlist, faixas, assets sem URL e contraste WCAG (texto ≥ 4,5:1). Nada foi enviado.',
      );
      return null;
    }
    this.localError.set(null);
    return { light, dark };
  }

  resetEditors(): void {
    this.tokensLight.set(cloneTokens(JJNEX_LIGHT_TOKENS));
    this.tokensDark.set(cloneTokens(JJNEX_DARK_TOKENS));
    this.serverPreview.set(null);
    this.localError.set(null);
  }

  async preview(): Promise<void> {
    const tokens = this.validEditorTokens();
    if (!tokens) return;
    this.busy.set(true);
    try {
      this.serverPreview.set(
        await firstValueFrom(this.api.adminPreview(tokens.light, tokens.dark)),
      );
    } catch (error) {
      this.serverPreview.set(null);
      this.toast.error(friendlyProblemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  async create(): Promise<void> {
    const tokens = this.validEditorTokens();
    if (!tokens) return;
    this.busy.set(true);
    try {
      const created = await firstValueFrom(
        this.api.adminCreate({
          slug: this.newSlug.trim(),
          name: this.newName.trim(),
          kind: this.newKind,
          priority: this.newPriority,
          tokensLight: tokens.light,
          tokensDark: tokens.dark,
          changeNote: this.changeNote.trim() || null,
        }),
      );
      this.toast.success(`Tema "${created.name}" criado como rascunho.`);
      this.newName = '';
      this.newSlug = '';
      await this.load();
      await this.select(created);
    } catch (error) {
      this.toast.error(friendlyProblemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  async updateMeta(): Promise<void> {
    const theme = this.selected();
    if (!theme) return;
    this.busy.set(true);
    try {
      const updated = await firstValueFrom(
        this.api.adminUpdate(theme.id, {
          name: this.editName.trim() || null,
          kind: this.editKind,
          priority: this.editPriority,
        }),
      );
      this.selected.set(updated);
      await this.load();
      this.toast.success('Tema atualizado.');
    } catch (error) {
      this.toast.error(friendlyProblemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  async saveVersion(): Promise<void> {
    const theme = this.selected();
    const tokens = this.validEditorTokens();
    if (!theme || !tokens) return;
    this.busy.set(true);
    try {
      const version = await firstValueFrom(
        this.api.adminCreateVersion(theme.id, {
          tokensLight: tokens.light,
          tokensDark: tokens.dark,
          changeNote: this.changeNote.trim() || null,
        }),
      );
      this.toast.success(`Versão ${version.version} salva (ainda não publicada).`);
      await this.load();
      await this.loadDetails(theme.id);
    } catch (error) {
      this.toast.error(friendlyProblemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  async publish(version?: number): Promise<void> {
    const theme = this.selected();
    if (!theme || !this.canPublish()) return;
    this.busy.set(true);
    try {
      const published = await firstValueFrom(this.api.adminPublish(theme.id, version));
      this.selected.set(published);
      await this.load();
      await this.loadDetails(theme.id);
      await this.themeService.refreshActiveTheme();
      this.toast.success(`Tema "${published.name}" publicado.`);
    } catch (error) {
      this.toast.error(friendlyProblemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  async rollback(version: number): Promise<void> {
    const theme = this.selected();
    if (!theme || !this.canPublish()) return;
    this.busy.set(true);
    try {
      const rolled = await firstValueFrom(this.api.adminRollback(theme.id, version));
      this.selected.set(rolled);
      await this.load();
      await this.loadDetails(theme.id);
      await this.themeService.refreshActiveTheme();
      this.toast.success(`Rollback concluído: nova versão publicada a partir da v${version}.`);
    } catch (error) {
      this.toast.error(friendlyProblemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  async archive(): Promise<void> {
    const theme = this.selected();
    if (!theme) return;
    this.busy.set(true);
    try {
      const archived = await firstValueFrom(this.api.adminArchive(theme.id));
      this.selected.set(archived);
      await this.load();
      await this.themeService.refreshActiveTheme();
      this.toast.success(`Tema "${archived.name}" arquivado.`);
    } catch (error) {
      this.toast.error(friendlyProblemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  async createSchedule(): Promise<void> {
    const theme = this.selected();
    if (!theme) return;
    if (!isValidTimezone(this.scheduleTimezone.trim())) {
      this.toast.error('Fuso de exibição inválido. Use um nome IANA, como America/Sao_Paulo.');
      return;
    }
    const startsAt = new Date(this.scheduleStart);
    const endsAt = new Date(this.scheduleEnd);
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt) {
      this.toast.error('Janela inválida: o fim precisa ser depois do início.');
      return;
    }
    this.busy.set(true);
    try {
      await firstValueFrom(
        this.api.adminCreateSchedule(theme.id, {
          startsAt: startsAt.toISOString(),
          endsAt: endsAt.toISOString(),
          displayTimezone: this.scheduleTimezone.trim(),
          priority: this.schedulePriority,
        }),
      );
      await this.loadDetails(theme.id);
      this.toast.success('Agenda criada (janela gravada em UTC).');
    } catch (error) {
      this.toast.error(friendlyProblemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  async deleteSchedule(schedule: ThemeSchedule): Promise<void> {
    const theme = this.selected();
    if (!theme) return;
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.adminDeleteSchedule(theme.id, schedule.id));
      this.schedules.set(this.schedules().filter((entry) => entry.id !== schedule.id));
      this.toast.success('Agenda cancelada.');
    } catch (error) {
      this.toast.error(friendlyProblemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  async exportTheme(): Promise<void> {
    const theme = this.selected();
    if (!theme) return;
    this.busy.set(true);
    try {
      const document = await firstValueFrom(this.api.adminExport(theme.id));
      this.themeJson = JSON.stringify(document, null, 2);
      this.importError.set(null);
      this.toast.success('JSON exportado para a área de importação/exportação abaixo.');
    } catch (error) {
      this.toast.error(friendlyProblemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  async importTheme(): Promise<void> {
    const parsed = parseThemeDocument(this.themeJson);
    if (!parsed.ok) {
      this.importError.set(parsed.error);
      return;
    }
    this.importError.set(null);
    this.busy.set(true);
    try {
      const created = await firstValueFrom(this.api.adminImport(parsed.document));
      this.toast.success(`Tema "${created.name}" importado como rascunho.`);
      await this.load();
      await this.select(created);
    } catch (error) {
      this.importError.set(friendlyProblemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  downloadJson(): void {
    const blob = new Blob([this.themeJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'tema-learningj.json';
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async readFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.themeJson = await file.text();
    this.importError.set(null);
    input.value = '';
  }
}
