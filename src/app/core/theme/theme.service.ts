import { DOCUMENT } from '@angular/common';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { DEFAULT_THEME, JJNEX_THEME_TOKENS, type EffectiveTheme } from './theme-tokens';

export type ThemePreference = 'light' | 'dark' | 'system';
export type { EffectiveTheme };

const STORAGE_KEY = 'learningj-theme';

function isThemePreference(value: string | null): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly mediaQuery = this.document.defaultView?.matchMedia(
    '(prefers-color-scheme: dark)',
  );

  private readonly systemDark = signal(this.mediaQuery?.matches ?? false);

  readonly preference = signal<ThemePreference>(this.readPreference());
  readonly effectiveTheme = computed<EffectiveTheme>(() => {
    const preference = this.preference();
    if (preference === 'system') {
      return this.systemDark() ? 'dark' : 'light';
    }
    return preference;
  });
  readonly tokens = computed(() => JJNEX_THEME_TOKENS[this.effectiveTheme()]);

  constructor() {
    this.mediaQuery?.addEventListener('change', (event) => {
      this.systemDark.set(event.matches);
    });
    effect(() => {
      this.document.documentElement.setAttribute('data-theme', this.effectiveTheme());
    });
  }

  setPreference(preference: ThemePreference): void {
    this.preference.set(preference);
    try {
      this.document.defaultView?.localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // Preferência de tema é cosmética; falhar silenciosamente não quebra a aplicação.
    }
  }

  toggle(): void {
    this.setPreference(this.effectiveTheme() === 'dark' ? 'light' : 'dark');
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
