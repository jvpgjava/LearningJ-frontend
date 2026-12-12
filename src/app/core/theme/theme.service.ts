import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  EASING_CSS,
  FONT_STACKS,
  validateActiveTheme,
} from '../../features/themes/data-access/theme-contract';
import type {
  ActiveTheme,
  RemoteThemeTokens,
  ThemeMode,
  ThemePreference as ServerThemePreference,
} from '../../features/themes/data-access/theme.models';
import { DEFAULT_THEME, JJNEX_THEME_TOKENS, type EffectiveTheme } from './theme-tokens';

export type ThemePreference = 'light' | 'dark' | 'system';
export type { EffectiveTheme };

const STORAGE_KEY = 'learningj-theme';

function isThemePreference(value: string | null): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

const REMOTE_VARS = [
  '--color-bg',
  '--color-surface',
  '--color-surface-raised',
  '--color-header',
  '--color-border',
  '--color-border-strong',
  '--color-text',
  '--color-text-muted',
  '--color-primary',
  '--color-primary-hover',
  '--color-on-primary',
  '--color-accent',
  '--color-success',
  '--color-success-bg',
  '--color-warning',
  '--color-warning-bg',
  '--color-danger',
  '--color-danger-bg',
  '--color-focus',
  '--color-skeleton',
  '--gradient-hero',
  '--font-sans',
  '--radius-sm',
  '--radius-md',
  '--radius-lg',
  '--space-1',
  '--space-2',
  '--space-3',
  '--space-4',
  '--space-5',
  '--space-6',
  '--space-8',
  '--motion-duration',
  '--motion-easing',
  '--heading-weight',
  '--type-scale',
] as const;

/**
 * Tema local (claro/escuro/sistema) + tema ativo do contrato comum (C08).
 * Tokens remotos só entram após validação estrita e são aplicados um a um
 * como custom properties — nunca CSS/HTML/URL do servidor. Inválido ou
 * indisponível mantém o fallback JJNex de theme-tokens/styles.css.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly http = inject(HttpClient, { optional: true });
  private readonly mediaQuery = this.document.defaultView?.matchMedia(
    '(prefers-color-scheme: dark)',
  );
  private readonly reducedMotionQuery = this.document.defaultView?.matchMedia(
    '(prefers-reduced-motion: reduce)',
  );

  private readonly systemDark = signal(this.mediaQuery?.matches ?? false);
  private readonly systemReducedMotion = signal(this.reducedMotionQuery?.matches ?? false);

  readonly preference = signal<ThemePreference>(this.readPreference());
  readonly effectiveTheme = computed<EffectiveTheme>(() => {
    const preference = this.preference();
    if (preference === 'system') {
      return this.systemDark() ? 'dark' : 'light';
    }
    return preference;
  });
  readonly tokens = computed(() => JJNEX_THEME_TOKENS[this.effectiveTheme()]);

  /** Tema ativo validado do backend; null = fallback local JJNex. */
  readonly activeTheme = signal<ActiveTheme | null>(null);
  /** Preferência salva no servidor (null para visitante/sem resposta). */
  readonly serverPreference = signal<ServerThemePreference | null>(null);
  readonly reducedMotion = computed(
    () =>
      this.systemReducedMotion() ||
      (this.serverPreference()?.reducedMotion ?? false) ||
      (this.activeTheme() !== null && !this.activeTheme()!.tokens.motion.enabled),
  );
  readonly seasonalBanner = computed(() => {
    const active = this.activeTheme();
    if (!active || !active.seasonal || active.kind === 'BASE') return null;
    if (this.serverPreference() && !this.serverPreference()!.seasonalEnabled) return null;
    return active;
  });

  constructor() {
    this.mediaQuery?.addEventListener('change', (event) => {
      this.systemDark.set(event.matches);
    });
    this.reducedMotionQuery?.addEventListener('change', (event) => {
      this.systemReducedMotion.set(event.matches);
    });
    effect(() => {
      const root = this.document.documentElement;
      root.setAttribute('data-theme', this.effectiveTheme());
      root.setAttribute('data-reduced-motion', String(this.reducedMotion()));
      const active = this.activeTheme();
      const expectedMode: ThemeMode = this.effectiveTheme() === 'dark' ? 'DARK' : 'LIGHT';
      if (active && active.mode === expectedMode) {
        this.applyRemoteTokens(active.tokens);
      } else {
        this.clearRemoteTokens();
      }
    });
  }

  setPreference(preference: ThemePreference): void {
    this.preference.set(preference);
    try {
      this.document.defaultView?.localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // Preferência de tema é cosmética; falhar silenciosamente não quebra a aplicação.
    }
    void this.refreshActiveTheme();
  }

  toggle(): void {
    this.setPreference(this.effectiveTheme() === 'dark' ? 'light' : 'dark');
  }

  /** Busca o tema ativo do modo efetivo; falha/inválido mantém o fallback. */
  async refreshActiveTheme(): Promise<void> {
    if (!this.http) return;
    const mode: ThemeMode = this.effectiveTheme() === 'dark' ? 'DARK' : 'LIGHT';
    try {
      const body = await firstValueFrom(
        this.http.get<unknown>(`/api/v1/themes/active?mode=${mode}`),
      );
      const active = validateActiveTheme(body);
      this.activeTheme.set(active && active.mode === mode ? active : null);
    } catch {
      this.activeTheme.set(null);
    }
  }

  /**
   * Com sessão: carrega a preferência do servidor (o modo preferido só
   * vale se não houver escolha local explícita neste aparelho) e busca o
   * tema ativo. Sem sessão, só o tema ativo público.
   */
  async initialize(authenticated: boolean): Promise<void> {
    if (authenticated && this.http) {
      try {
        const preference = await firstValueFrom(
          this.http.get<ServerThemePreference>('/api/v1/me/theme-preference'),
        );
        if (
          preference &&
          typeof preference.seasonalEnabled === 'boolean' &&
          typeof preference.reducedMotion === 'boolean' &&
          (preference.preferredMode === 'LIGHT' || preference.preferredMode === 'DARK')
        ) {
          this.serverPreference.set(preference);
          if (!this.hasStoredPreference()) {
            this.preference.set(preference.preferredMode === 'DARK' ? 'dark' : 'light');
          }
        }
      } catch {
        this.serverPreference.set(null);
      }
    }
    await this.refreshActiveTheme();
  }

  /** Salva a preferência no servidor e reaplica o tema ativo. */
  async saveServerPreference(
    preference: ServerThemePreference,
  ): Promise<ServerThemePreference> {
    if (!this.http) throw new Error('HTTP indisponível');
    const saved = await firstValueFrom(
      this.http.put<ServerThemePreference>('/api/v1/me/theme-preference', preference),
    );
    this.serverPreference.set(saved);
    this.setPreference(saved.preferredMode === 'DARK' ? 'dark' : 'light');
    return saved;
  }

  private applyRemoteTokens(tokens: RemoteThemeTokens): void {
    const root = this.document.documentElement;
    const colors = tokens.colors;
    const set = (name: string, value: string) => root.style.setProperty(name, value);
    set('--color-bg', colors.background);
    set('--color-surface', colors.surface);
    set('--color-surface-raised', colors.surface);
    set('--color-header', colors.background);
    set('--color-border', colors.border);
    set('--color-border-strong', colors.border);
    set('--color-text', colors.text);
    set('--color-text-muted', colors.mutedText);
    set('--color-primary', colors.primary);
    set('--color-primary-hover', colors.accent);
    set('--color-on-primary', colors.onPrimary);
    set('--color-accent', colors.accent);
    set('--color-success', colors.success);
    set('--color-success-bg', colors.surface);
    set('--color-warning', colors.warning);
    set('--color-warning-bg', colors.surface);
    set('--color-danger', colors.danger);
    set('--color-danger-bg', colors.surface);
    set('--color-focus', colors.accent);
    set('--color-skeleton', colors.surface);
    set(
      '--gradient-hero',
      `linear-gradient(135deg, ${colors.surface} 0%, ${colors.background} 100%)`,
    );
    set('--font-sans', FONT_STACKS[tokens.typography.fontFamily]);
    set('--heading-weight', String(tokens.typography.headingWeight));
    set('--type-scale', String(tokens.typography.scaleRatio));
    root.style.fontSize = `${tokens.typography.baseFontSizePx}px`;
    const unit = tokens.spacing.unitPx * (tokens.spacing.density === 'COMPACT' ? 0.75 : 1);
    set('--space-1', `${unit}px`);
    set('--space-2', `${unit * 2}px`);
    set('--space-3', `${unit * 3}px`);
    set('--space-4', `${unit * 4}px`);
    set('--space-5', `${unit * 6}px`);
    set('--space-6', `${unit * 8}px`);
    set('--space-8', `${unit * 12}px`);
    set('--radius-sm', `${tokens.radius.smallPx}px`);
    set('--radius-md', `${tokens.radius.mediumPx}px`);
    set('--radius-lg', `${tokens.radius.largePx}px`);
    const motionOff = this.reducedMotion() || !tokens.motion.enabled;
    set('--motion-duration', motionOff ? '0ms' : `${tokens.motion.durationMs}ms`);
    set('--motion-easing', EASING_CSS[tokens.motion.easing]);
  }

  private clearRemoteTokens(): void {
    const root = this.document.documentElement;
    for (const name of REMOTE_VARS) {
      root.style.removeProperty(name);
    }
    root.style.fontSize = '';
  }

  private hasStoredPreference(): boolean {
    try {
      return isThemePreference(
        this.document.defaultView?.localStorage.getItem(STORAGE_KEY) ?? null,
      );
    } catch {
      return false;
    }
  }

  private readPreference(): ThemePreference {
    try {
      const stored = this.document.defaultView?.localStorage.getItem(STORAGE_KEY) ?? null;
      return isThemePreference(stored) ? stored : DEFAULT_THEME;
    } catch {
      return DEFAULT_THEME;
    }
  }
}
