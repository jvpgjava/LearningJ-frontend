import {
  JJNEX_DARK_TOKENS,
  JJNEX_LIGHT_TOKENS,
  cloneTokens,
  contrastFailures,
  contrastRatio,
  contrastReport,
  isValidTimezone,
  parseThemeDocument,
  validateActiveTheme,
  validateThemeTokens,
} from './theme-contract';

describe('contrato de temas (C08)', () => {
  it('aceita os seeds JJNex claro e escuro com contraste AA', () => {
    expect(validateThemeTokens(JJNEX_DARK_TOKENS)).not.toBeNull();
    expect(validateThemeTokens(JJNEX_LIGHT_TOKENS)).not.toBeNull();
    expect(contrastFailures(contrastReport(JJNEX_DARK_TOKENS))).toEqual([]);
    expect(contrastRatio('#FFFFFF', '#050D1F')).toBeGreaterThan(15);
  });

  it('rejeita cor fora de #RRGGBB, CSS e URL', () => {
    const css = cloneTokens(JJNEX_DARK_TOKENS);
    css.colors.background = 'red; background:url(https://evil.example/x)';
    expect(validateThemeTokens(css)).toBeNull();
    const short = cloneTokens(JJNEX_DARK_TOKENS);
    short.colors.primary = '#38B';
    expect(validateThemeTokens(short)).toBeNull();
  });

  it('rejeita fonte fora da allowlist e faixas inválidas', () => {
    const font = cloneTokens(JJNEX_DARK_TOKENS) as unknown as Record<string, unknown>;
    (font['typography'] as Record<string, unknown>)['fontFamily'] = 'Comic Sans MS';
    expect(validateThemeTokens(font)).toBeNull();
    const size = cloneTokens(JJNEX_DARK_TOKENS);
    size.typography.baseFontSizePx = 32;
    expect(validateThemeTokens(size)).toBeNull();
    const motion = cloneTokens(JJNEX_DARK_TOKENS);
    motion.motion.durationMs = 5000;
    expect(validateThemeTokens(motion)).toBeNull();
  });

  it('rejeita asset com URL, chave desconhecida e campo extra', () => {
    const url = cloneTokens(JJNEX_DARK_TOKENS);
    url.assets = [{ key: 'LOGO', assetId: 'https://evil.example/logo.png' }];
    expect(validateThemeTokens(url)).toBeNull();
    const extra = { ...cloneTokens(JJNEX_DARK_TOKENS), customCss: 'body{display:none}' };
    expect(validateThemeTokens(extra)).toBeNull();
  });

  it('rejeita contraste insuficiente', () => {
    const low = cloneTokens(JJNEX_DARK_TOKENS);
    low.colors.text = '#0A1830';
    expect(validateThemeTokens(low)).toBeNull();
    expect(contrastFailures(contrastReport(low)).length).toBeGreaterThan(0);
  });

  it('valida tema ativo completo e rejeita modo/kind inválidos', () => {
    const active = {
      slug: 'learningj-base',
      name: 'LearningJ Base',
      kind: 'BASE',
      version: 0,
      mode: 'DARK',
      tokens: JJNEX_DARK_TOKENS,
      seasonal: false,
      scheduleDisplayTimezone: null,
    };
    expect(validateActiveTheme(active)?.slug).toBe('learningj-base');
    expect(validateActiveTheme({ ...active, mode: 'NEON' })).toBeNull();
    expect(validateActiveTheme({ ...active, script: 'alert(1)' })).toBeNull();
    expect(validateActiveTheme(null)).toBeNull();
  });

  it('import JSON aceita documento válido e rejeita desconhecidos', () => {
    const doc = {
      schemaVersion: 1,
      slug: 'tema-teste',
      name: 'Tema teste',
      kind: 'SEASONAL',
      priority: 5,
      tokensLight: JJNEX_LIGHT_TOKENS,
      tokensDark: JJNEX_DARK_TOKENS,
    };
    const ok = parseThemeDocument(JSON.stringify(doc));
    expect(ok.ok).toBe(true);
    const unknown = parseThemeDocument(JSON.stringify({ ...doc, fontUrl: 'https://x' }));
    expect(unknown.ok).toBe(false);
    expect(parseThemeDocument('{quebrado').ok).toBe(false);
    expect(parseThemeDocument(JSON.stringify({ ...doc, schemaVersion: 2 })).ok).toBe(false);
    expect(
      parseThemeDocument(JSON.stringify({ ...doc, tokensLight: null, tokensDark: null })).ok,
    ).toBe(false);
  });

  it('valida timezone IANA', () => {
    expect(isValidTimezone('America/Sao_Paulo')).toBe(true);
    expect(isValidTimezone('UTC')).toBe(true);
    expect(isValidTimezone('Marte/Olimpo')).toBe(false);
    expect(isValidTimezone('')).toBe(false);
  });
});
