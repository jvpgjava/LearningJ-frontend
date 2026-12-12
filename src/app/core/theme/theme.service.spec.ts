import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('usa o tema escuro JJNex quando não há preferência salva', () => {
    const service = TestBed.runInInjectionContext(() => new ThemeService());
    expect(service.preference()).toBe('dark');
    expect(service.effectiveTheme()).toBe('dark');
    expect(service.tokens().bg).toBe('#050d1f');
    expect(service.tokens().primary).toBe('#38bdf8');
  });

  it('respeita a preferência clara salva', () => {
    localStorage.setItem('learningj-theme', 'light');
    const service = TestBed.runInInjectionContext(() => new ThemeService());
    expect(service.preference()).toBe('light');
    expect(service.effectiveTheme()).toBe('light');
  });

  it('respeita a preferência de sistema salva', () => {
    localStorage.setItem('learningj-theme', 'system');
    const service = TestBed.runInInjectionContext(() => new ThemeService());
    expect(service.preference()).toBe('system');
    expect(['light', 'dark']).toContain(service.effectiveTheme());
  });

  it('aplica e persiste a preferência escolhida', () => {
    const service = TestBed.runInInjectionContext(() => new ThemeService());
    service.setPreference('dark');
    TestBed.flushEffects();
    expect(service.preference()).toBe('dark');
    expect(service.effectiveTheme()).toBe('dark');
    expect(localStorage.getItem('learningj-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('alterna entre claro e escuro', () => {
    const service = TestBed.runInInjectionContext(() => new ThemeService());
    service.setPreference('light');
    service.toggle();
    expect(service.effectiveTheme()).toBe('dark');
    service.toggle();
    expect(service.effectiveTheme()).toBe('light');
  });

  it('ignora valor salvo inválido', () => {
    localStorage.setItem('learningj-theme', 'neon');
    const service = TestBed.runInInjectionContext(() => new ThemeService());
    expect(service.preference()).toBe('dark');
    expect(service.effectiveTheme()).toBe('dark');
  });
});

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { JJNEX_DARK_TOKENS, cloneTokens } from '../../features/themes/data-access/theme-contract';

describe('ThemeService — tema ativo remoto (C08)', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('style');
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    document.documentElement.removeAttribute('style');
  });

  function activeBody(seasonal = false) {
    return {
      slug: seasonal ? 'inverno-2026' : 'learningj-base',
      name: seasonal ? 'Inverno 2026' : 'LearningJ Base',
      kind: seasonal ? 'SEASONAL' : 'BASE',
      version: 1,
      mode: 'DARK',
      tokens: JJNEX_DARK_TOKENS,
      seasonal,
      scheduleDisplayTimezone: seasonal ? 'America/Sao_Paulo' : null,
    };
  }

  it('aplica tokens validados como custom properties individuais', async () => {
    const service = TestBed.inject(ThemeService);
    const http = TestBed.inject(HttpTestingController);
    const promise = service.refreshActiveTheme();
    http.expectOne('/api/v1/themes/active?mode=DARK').flush(activeBody(true));
    await promise;
    TestBed.flushEffects();
    expect(service.activeTheme()?.slug).toBe('inverno-2026');
    expect(service.seasonalBanner()?.name).toBe('Inverno 2026');
    expect(document.documentElement.style.getPropertyValue('--color-bg')).toBe('#050D1F');
    expect(document.documentElement.style.getPropertyValue('--color-primary')).toBe('#38BDF8');
  });

  it('rejeita tema inválido e mantém fallback JJNex', async () => {
    const service = TestBed.inject(ThemeService);
    const http = TestBed.inject(HttpTestingController);
    const bad = activeBody();
    const tokens = cloneTokens(JJNEX_DARK_TOKENS);
    tokens.colors.background = 'red; } body { display:none';
    const promise = service.refreshActiveTheme();
    http.expectOne('/api/v1/themes/active?mode=DARK').flush({ ...bad, tokens });
    await promise;
    TestBed.flushEffects();
    expect(service.activeTheme()).toBeNull();
    expect(document.documentElement.style.getPropertyValue('--color-bg')).toBe('');
    expect(service.tokens().bg).toBe('#050d1f');
  });

  it('indisponível mantém fallback e banner sazonal respeita opt-out', async () => {
    const service = TestBed.inject(ThemeService);
    const http = TestBed.inject(HttpTestingController);
    const promise = service.initialize(true);
    http
      .expectOne('/api/v1/me/theme-preference')
      .flush({ seasonalEnabled: false, reducedMotion: true, preferredMode: 'DARK' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/v1/themes/active?mode=DARK').flush(activeBody(true));
    await promise;
    expect(service.reducedMotion()).toBe(true);
    expect(service.seasonalBanner()).toBeNull();
    TestBed.flushEffects();
    expect(document.documentElement.getAttribute('data-reduced-motion')).toBe('true');
    expect(document.documentElement.style.getPropertyValue('--motion-duration')).toBe('0ms');
  });
});
