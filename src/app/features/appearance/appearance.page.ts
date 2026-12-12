import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { friendlyProblemMessage } from '../../core/http/problem-details';
import { ThemeService, type ThemePreference } from '../../core/theme/theme.service';
import { ToastService } from '../../core/toast/toast.service';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import {
  THEME_KIND_LABELS,
  THEME_STATUS_LABELS,
  type ThemeMode,
  type ThemeSummary,
} from '../themes/data-access/theme.models';
import { ThemesApiService } from '../themes/data-access/themes-api.service';

/** Aparência (C08): modo, tema sazonal, movimento reduzido e tema ativo. */
@Component({
  selector: 'app-appearance-page',
  imports: [FormsModule, RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Aparência e preferências</h1>
    <p class="muted">
      O tema ativo vem do contrato comum da plataforma (tokens tipados e validados). Se ele estiver
      indisponível ou inválido, a identidade JJNex local assume automaticamente.
    </p>

    @if (themeService.seasonalBanner(); as banner) {
      <p class="notice seasonal" role="status">
        Tema {{ kindLabel(banner.kind).toLowerCase() }} ativo: <strong>{{ banner.name }}</strong>.
        Você pode desativar temas sazonais abaixo.
      </p>
    }

    <section class="card" aria-labelledby="tema-ativo">
      <h2 id="tema-ativo">Tema ativo agora</h2>
      @if (themeService.activeTheme(); as active) {
        <p>
          <strong>{{ active.name }}</strong>
          <span class="badge badge-accent">{{ kindLabel(active.kind) }}</span>
          <span class="badge">{{ active.mode === 'DARK' ? 'Escuro' : 'Claro' }}</span>
        </p>
        <p class="muted">
          Versão {{ active.version === 0 ? 'base embutida do servidor' : active.version }} ·
          {{ active.seasonal ? 'janela sazonal/campanha em vigor' : 'tema base da plataforma' }}
          @if (active.scheduleDisplayTimezone) {
            · agenda exibida em {{ active.scheduleDisplayTimezone }}
          }
        </p>
        <div class="swatches" aria-label="Cores principais do tema ativo">
          <span [style.background]="active.tokens.colors.background" title="Fundo"></span>
          <span [style.background]="active.tokens.colors.surface" title="Superfície"></span>
          <span [style.background]="active.tokens.colors.primary" title="Primária"></span>
          <span [style.background]="active.tokens.colors.accent" title="Destaque"></span>
          <span [style.background]="active.tokens.colors.text" title="Texto"></span>
        </div>
      } @else {
        <p>
          <strong>Identidade JJNex (fallback local)</strong>
          <span class="badge">{{
            themeService.effectiveTheme() === 'dark' ? 'Escuro' : 'Claro'
          }}</span>
        </p>
        <p class="muted">
          O tema do servidor não respondeu ou não passou na validação de contraste/formato — nada
          foi aplicado a partir dele.
        </p>
      }
      <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="refresh()">
        Verificar tema ativo novamente
      </button>
    </section>

    <section class="card" aria-labelledby="minhas-preferencias">
      <h2 id="minhas-preferencias">Minhas preferências</h2>
      @if (loading()) {
        <app-skeleton [lines]="3" />
      } @else if (error()) {
        <p class="notice notice-error" role="alert">{{ error() }}</p>
        <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
      } @else {
        <form (ngSubmit)="save()">
          <fieldset>
            <legend>Modo neste aparelho</legend>
            <label class="check">
              <input
                type="radio"
                name="localMode"
                value="dark"
                [ngModel]="localMode"
                (ngModelChange)="setLocalMode($event)"
              />
              Escuro (JJNex)
            </label>
            <label class="check">
              <input
                type="radio"
                name="localMode"
                value="light"
                [ngModel]="localMode"
                (ngModelChange)="setLocalMode($event)"
              />
              Claro
            </label>
            <label class="check">
              <input
                type="radio"
                name="localMode"
                value="system"
                [ngModel]="localMode"
                (ngModelChange)="setLocalMode($event)"
              />
              Seguir o sistema
            </label>
            <p class="muted">
              A escolha local vale neste aparelho. O modo preferido salvo na conta (abaixo) é usado
              em aparelhos sem escolha local.
            </p>
          </fieldset>
          <label class="field">
            Modo preferido da conta
            <select class="field-select" name="preferredMode" [(ngModel)]="preferredMode">
              <option value="DARK">Escuro</option>
              <option value="LIGHT">Claro</option>
            </select>
          </label>
          <label class="check">
            <input type="checkbox" name="seasonalEnabled" [(ngModel)]="seasonalEnabled" />
            Permitir temas sazonais e de campanha
          </label>
          <label class="check">
            <input type="checkbox" name="reducedMotion" [(ngModel)]="reducedMotion" />
            Reduzir movimento (animações e transições)
          </label>
          @if (themeService.reducedMotion()) {
            <p class="muted" role="status">
              Movimento reduzido está ativo agora (preferência da conta, do tema ou do sistema).
            </p>
          }
          <button type="submit" class="btn btn-primary" [disabled]="busy()">
            Salvar na minha conta
          </button>
        </form>
      }
      <p class="muted links">
        Notificações e e-mail: <a routerLink="/app/notificacoes">central de notificações</a> ·
        Ranking e medalhas: <a routerLink="/app/gamificacao">progresso e conquistas</a>.
      </p>
    </section>

    <section aria-labelledby="temas-publicados">
      <h2 id="temas-publicados">Temas publicados</h2>
      @if (publishedError()) {
        <p class="notice notice-error" role="alert">{{ publishedError() }}</p>
      } @else if (published().length === 0) {
        <p class="muted">Nenhum tema publicado além do base embutido.</p>
      } @else {
        <ul class="card-grid">
          @for (theme of published(); track theme.id) {
            <li class="card">
              <span class="badge badge-accent">{{ kindLabel(theme.kind) }}</span>
              <span class="badge">{{ statusLabel(theme) }}</span>
              <h3>{{ theme.name }}</h3>
              <p class="muted">
                {{ theme.slug }} · versão publicada {{ theme.publishedVersion ?? '—' }}
              </p>
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    section {
      margin-bottom: var(--space-5);
    }
    form {
      display: grid;
      gap: var(--space-4);
    }
    fieldset {
      display: grid;
      gap: var(--space-2);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: var(--space-4);
    }
    .check {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      font-weight: 500;
    }
    .field {
      display: grid;
      gap: var(--space-1);
      max-width: 20rem;
    }
    .swatches {
      display: flex;
      gap: var(--space-2);
      margin-bottom: var(--space-4);
    }
    .swatches span {
      width: 2.5rem;
      height: 2.5rem;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
    }
    .seasonal {
      border-color: var(--color-accent);
    }
    .links {
      margin-top: var(--space-4);
    }
  `,
})
export class AppearancePageComponent implements OnInit {
  readonly themeService = inject(ThemeService);
  private readonly api = inject(ThemesApiService);
  private readonly toast = inject(ToastService);

  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly published = signal<readonly ThemeSummary[]>([]);
  readonly publishedError = signal<string | null>(null);

  localMode: ThemePreference = this.themeService.preference();
  preferredMode: ThemeMode = 'DARK';
  seasonalEnabled = true;
  reducedMotion = false;

  ngOnInit(): void {
    void this.load();
  }

  kindLabel(kind: ThemeSummary['kind']): string {
    return THEME_KIND_LABELS[kind];
  }

  statusLabel(theme: ThemeSummary): string {
    return THEME_STATUS_LABELS[theme.status];
  }

  setLocalMode(mode: ThemePreference): void {
    this.localMode = mode;
    this.themeService.setPreference(mode);
  }

  async refresh(): Promise<void> {
    this.busy.set(true);
    await this.themeService.refreshActiveTheme();
    this.busy.set(false);
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const preference = await firstValueFrom(this.api.myPreference());
      this.preferredMode = preference.preferredMode;
      this.seasonalEnabled = preference.seasonalEnabled;
      this.reducedMotion = preference.reducedMotion;
      this.themeService.serverPreference.set(preference);
    } catch (error) {
      this.error.set(friendlyProblemMessage(error));
    } finally {
      this.loading.set(false);
    }
    try {
      this.published.set(await firstValueFrom(this.api.publishedThemes()));
      this.publishedError.set(null);
    } catch (error) {
      this.publishedError.set(friendlyProblemMessage(error));
    }
  }

  async save(): Promise<void> {
    this.busy.set(true);
    try {
      const saved = await this.themeService.saveServerPreference({
        seasonalEnabled: this.seasonalEnabled,
        reducedMotion: this.reducedMotion,
        preferredMode: this.preferredMode,
      });
      this.localMode = this.themeService.preference();
      this.toast.success(
        saved.seasonalEnabled
          ? 'Preferências de aparência salvas.'
          : 'Preferências salvas: temas sazonais desativados para você.',
      );
    } catch (error) {
      this.toast.error(friendlyProblemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
