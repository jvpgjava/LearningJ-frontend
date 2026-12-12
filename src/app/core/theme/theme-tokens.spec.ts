import { DEFAULT_THEME, JJNEX_THEME_TOKENS } from './theme-tokens';

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const [r, g, b] = channels.map((channel) =>
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground: string, background: string): number {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('tokens JJNex', () => {
  it('usa o escuro azul-marinho como padrão', () => {
    expect(DEFAULT_THEME).toBe('dark');
    expect(JJNEX_THEME_TOKENS.dark.bg).toBe('#050d1f');
    expect(JJNEX_THEME_TOKENS.dark.text).toBe('#ffffff');
  });

  it('mantém as mesmas chaves nos dois temas', () => {
    expect(Object.keys(JJNEX_THEME_TOKENS.light).sort()).toEqual(
      Object.keys(JJNEX_THEME_TOKENS.dark).sort(),
    );
  });

  it.each(['dark', 'light'] as const)(
    'atinge contraste WCAG AA nos pares principais do tema %s',
    (theme) => {
      const tokens = JJNEX_THEME_TOKENS[theme];
      const pairs: ReadonlyArray<readonly [string, string]> = [
        [tokens.text, tokens.bg],
        [tokens.text, tokens.surfaceRaised],
        [tokens.textMuted, tokens.bg],
        [tokens.textMuted, tokens.surfaceRaised],
        [tokens.primary, tokens.bg],
        [tokens.primary, tokens.surfaceRaised],
        [tokens.onPrimary, tokens.primary],
        [tokens.onPrimary, tokens.primaryHover],
        [tokens.danger, tokens.dangerBg],
        [tokens.onDanger, tokens.dangerBtn],
        [tokens.success, tokens.successBg],
        [tokens.warning, tokens.warningBg],
      ];
      for (const [foreground, background] of pairs) {
        expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});
