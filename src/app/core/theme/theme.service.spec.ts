import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('usa o tema do sistema quando não há preferência salva', () => {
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
    expect(service.preference()).toBe('system');
  });
});
