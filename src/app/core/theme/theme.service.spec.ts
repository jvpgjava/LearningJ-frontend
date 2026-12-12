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
