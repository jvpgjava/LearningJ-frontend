import {
  COLOR_KEYS,
  FONT_FAMILIES,
  type ActiveTheme,
  type ContrastReport,
  type FontFamily,
  type RemoteThemeTokens,
  type ThemeDocument,
} from './theme.models';

const HEX = /^#[0-9a-fA-F]{6}$/;
const ASSET_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{1,63}$/;
const DENSITIES = ['COMPACT', 'COMFORTABLE'];
const EASINGS = ['LINEAR', 'EASE_IN', 'EASE_OUT', 'EASE_IN_OUT'];
const ASSET_KEYS = ['LOGO', 'HERO_PATTERN', 'SEASONAL_BADGE'];
const KINDS = ['BASE', 'SEASONAL', 'CAMPAIGN'];

/** Assets locais conhecidos; qualquer outro assetId nunca é carregado. */
export const KNOWN_ASSET_IDS: ReadonlySet<string> = new Set([
  'learningj-logo',
  'learningj-logo-dark',
]);

export const FONT_STACKS: Readonly<Record<FontFamily, string>> = {
  INTER: "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  ROBOTO: "'Roboto', system-ui, -apple-system, 'Segoe UI', sans-serif",
  OPEN_SANS: "'Open Sans', system-ui, -apple-system, 'Segoe UI', sans-serif",
  LATO: "'Lato', system-ui, -apple-system, 'Segoe UI', sans-serif",
  SOURCE_SERIF: "'Source Serif 4', Georgia, 'Times New Roman', serif",
  JETBRAINS_MONO: "'JetBrains Mono', ui-monospace, Consolas, monospace",
};

export const EASING_CSS: Readonly<Record<string, string>> = {
  LINEAR: 'linear',
  EASE_IN: 'ease-in',
  EASE_OUT: 'ease-out',
  EASE_IN_OUT: 'ease-in-out',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value);
  return actual.length === keys.length && keys.every((key) => key in value);
}

function intIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function numberIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const [r, g, b] = channels.map((channel) =>
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(first: string, second: string): number {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

export function contrastReport(tokens: RemoteThemeTokens): ContrastReport {
  const colors = tokens.colors;
  return {
    textOnBackground: contrastRatio(colors.text, colors.background),
    mutedOnBackground: contrastRatio(colors.mutedText, colors.background),
    onPrimaryOnPrimary: contrastRatio(colors.onPrimary, colors.primary),
    primaryOnBackground: contrastRatio(colors.primary, colors.background),
    accentOnBackground: contrastRatio(colors.accent, colors.background),
  };
}

export function contrastFailures(report: ContrastReport): string[] {
  const failures: string[] = [];
  if (report.textOnBackground < 4.5) failures.push('texto/fundo abaixo de 4,5:1');
  if (report.mutedOnBackground < 4.5) failures.push('texto secundário/fundo abaixo de 4,5:1');
  if (report.onPrimaryOnPrimary < 4.5) failures.push('texto sobre primária abaixo de 4,5:1');
  if (report.primaryOnBackground < 3) failures.push('primária/fundo abaixo de 3:1');
  if (report.accentOnBackground < 3) failures.push('destaque/fundo abaixo de 3:1');
  return failures;
}

/**
 * Validação estrita dos tokens remotos: chaves exatas, hex, enums de
 * allowlist e faixas do contrato. Qualquer CSS/JS/HTML/URL ou campo
 * desconhecido reprova o conjunto inteiro (fallback local assume).
 */
export function validateThemeTokens(value: unknown): RemoteThemeTokens | null {
  if (!isRecord(value)) return null;
  const keys = ['colors', 'typography', 'spacing', 'radius', 'motion'];
  const hasAssets = 'assets' in value;
  if (!exactKeys(value, hasAssets ? [...keys, 'assets'] : keys)) return null;
  const { colors, typography, spacing, radius, motion } = value;
  if (!isRecord(colors) || !exactKeys(colors, COLOR_KEYS)) return null;
  for (const key of COLOR_KEYS) {
    if (typeof colors[key] !== 'string' || !HEX.test(colors[key])) return null;
  }
  if (
    !isRecord(typography) ||
    !exactKeys(typography, ['fontFamily', 'baseFontSizePx', 'scaleRatio', 'headingWeight']) ||
    !FONT_FAMILIES.includes(typography['fontFamily'] as FontFamily) ||
    !intIn(typography['baseFontSizePx'], 14, 20) ||
    !numberIn(typography['scaleRatio'], 1.1, 1.6) ||
    !intIn(typography['headingWeight'], 400, 900)
  ) {
    return null;
  }
  if (
    !isRecord(spacing) ||
    !exactKeys(spacing, ['unitPx', 'density']) ||
    !intIn(spacing['unitPx'], 2, 12) ||
    !DENSITIES.includes(spacing['density'] as string)
  ) {
    return null;
  }
  if (
    !isRecord(radius) ||
    !exactKeys(radius, ['smallPx', 'mediumPx', 'largePx']) ||
    !intIn(radius['smallPx'], 0, 32) ||
    !intIn(radius['mediumPx'], 0, 32) ||
    !intIn(radius['largePx'], 0, 48)
  ) {
    return null;
  }
  if (
    !isRecord(motion) ||
    !exactKeys(motion, ['enabled', 'durationMs', 'easing']) ||
    typeof motion['enabled'] !== 'boolean' ||
    !intIn(motion['durationMs'], 0, 600) ||
    !EASINGS.includes(motion['easing'] as string)
  ) {
    return null;
  }
  const assets = hasAssets ? value['assets'] : [];
  if (!Array.isArray(assets) || assets.length > 8) return null;
  for (const asset of assets) {
    if (
      !isRecord(asset) ||
      !exactKeys(asset, ['key', 'assetId']) ||
      !ASSET_KEYS.includes(asset['key'] as string) ||
      typeof asset['assetId'] !== 'string' ||
      !ASSET_ID.test(asset['assetId'])
    ) {
      return null;
    }
  }
  const tokens = { ...(value as unknown as RemoteThemeTokens), assets };
  return contrastFailures(contrastReport(tokens)).length === 0 ? tokens : null;
}

export function validateActiveTheme(value: unknown): ActiveTheme | null {
  if (!isRecord(value)) return null;
  if (
    !exactKeys(value, [
      'slug',
      'name',
      'kind',
      'version',
      'mode',
      'tokens',
      'seasonal',
      'scheduleDisplayTimezone',
    ])
  ) {
    return null;
  }
  const tokens = validateThemeTokens(value['tokens']);
  if (
    !tokens ||
    typeof value['slug'] !== 'string' ||
    !SLUG.test(value['slug']) ||
    typeof value['name'] !== 'string' ||
    value['name'].length === 0 ||
    value['name'].length > 120 ||
    !KINDS.includes(value['kind'] as string) ||
    !intIn(value['version'], 0, Number.MAX_SAFE_INTEGER) ||
    (value['mode'] !== 'LIGHT' && value['mode'] !== 'DARK') ||
    typeof value['seasonal'] !== 'boolean' ||
    (value['scheduleDisplayTimezone'] !== null &&
      typeof value['scheduleDisplayTimezone'] !== 'string')
  ) {
    return null;
  }
  return { ...(value as unknown as ActiveTheme), tokens };
}

export type ThemeDocumentParse =
  { ok: true; document: ThemeDocument } | { ok: false; error: string };

/** Import JSON: schema fechado, sem campos desconhecidos nem URL/fonte livre. */
export function parseThemeDocument(text: string): ThemeDocumentParse {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'JSON inválido: verifique a sintaxe do documento.' };
  }
  if (!isRecord(parsed)) return { ok: false, error: 'O documento deve ser um objeto JSON.' };
  const allowed = [
    'schemaVersion',
    'slug',
    'name',
    'kind',
    'priority',
    'tokensLight',
    'tokensDark',
  ];
  const unknown = Object.keys(parsed).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) {
    return { ok: false, error: `Campos desconhecidos rejeitados: ${unknown.join(', ')}.` };
  }
  if (parsed['schemaVersion'] !== 1) {
    return { ok: false, error: 'schemaVersion deve ser 1.' };
  }
  if (typeof parsed['slug'] !== 'string' || !SLUG.test(parsed['slug'])) {
    return { ok: false, error: 'slug inválido (minúsculas, números e hífens, 2–64 caracteres).' };
  }
  if (typeof parsed['name'] !== 'string' || !parsed['name'].trim() || parsed['name'].length > 120) {
    return { ok: false, error: 'name é obrigatório (até 120 caracteres).' };
  }
  if (!KINDS.includes(parsed['kind'] as string)) {
    return { ok: false, error: 'kind deve ser BASE, SEASONAL ou CAMPAIGN.' };
  }
  const priority = parsed['priority'] ?? 0;
  if (!intIn(priority, -1000, 1000)) {
    return { ok: false, error: 'priority deve ser um inteiro.' };
  }
  const tokensLight =
    parsed['tokensLight'] == null ? null : validateThemeTokens(parsed['tokensLight']);
  const tokensDark =
    parsed['tokensDark'] == null ? null : validateThemeTokens(parsed['tokensDark']);
  if (parsed['tokensLight'] != null && !tokensLight) {
    return {
      ok: false,
      error: 'tokensLight inválidos: cores #RRGGBB, fonte da allowlist, faixas e contraste WCAG.',
    };
  }
  if (parsed['tokensDark'] != null && !tokensDark) {
    return {
      ok: false,
      error: 'tokensDark inválidos: cores #RRGGBB, fonte da allowlist, faixas e contraste WCAG.',
    };
  }
  if (!tokensLight && !tokensDark) {
    return { ok: false, error: 'Informe tokensLight e/ou tokensDark.' };
  }
  return {
    ok: true,
    document: {
      schemaVersion: 1,
      slug: parsed['slug'],
      name: parsed['name'],
      kind: parsed['kind'] as ThemeDocument['kind'],
      priority,
      tokensLight,
      tokensDark,
    },
  };
}

export function isValidTimezone(value: string): boolean {
  if (!value || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat('pt-BR', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const COMMON_TIMEZONES: readonly string[] = [
  'America/Sao_Paulo',
  'America/Manaus',
  'America/Fortaleza',
  'America/Recife',
  'America/Bahia',
  'America/Belem',
  'America/Cuiaba',
  'America/Porto_Velho',
  'America/Rio_Branco',
  'America/Noronha',
  'UTC',
  'Europe/Lisbon',
];

function baseTokens(colors: RemoteThemeTokens['colors'], logo: string): RemoteThemeTokens {
  return {
    colors,
    typography: { fontFamily: 'INTER', baseFontSizePx: 16, scaleRatio: 1.25, headingWeight: 700 },
    spacing: { unitPx: 4, density: 'COMFORTABLE' },
    radius: { smallPx: 6, mediumPx: 10, largePx: 16 },
    motion: { enabled: true, durationMs: 200, easing: 'EASE_IN_OUT' },
    assets: [{ key: 'LOGO', assetId: logo }],
  };
}

/** Seed escuro JJNex do backend (baseDark) — ponto de partida do editor. */
export const JJNEX_DARK_TOKENS: RemoteThemeTokens = baseTokens(
  {
    background: '#050D1F',
    surface: '#0A1830',
    text: '#FFFFFF',
    mutedText: '#C7D8F2',
    primary: '#38BDF8',
    onPrimary: '#050D1F',
    accent: '#22D3EE',
    border: '#1E3A5F',
    success: '#4ADE80',
    warning: '#FBBF24',
    danger: '#F87171',
  },
  'learningj-logo-dark',
);

/** Claro JJNex local (mesma família azul), contraste AA. */
export const JJNEX_LIGHT_TOKENS: RemoteThemeTokens = baseTokens(
  {
    background: '#F2F7FC',
    surface: '#FFFFFF',
    text: '#071A2E',
    mutedText: '#3D5A73',
    primary: '#0369A1',
    onPrimary: '#FFFFFF',
    accent: '#0284C7',
    border: '#B9D0E4',
    success: '#146C2E',
    warning: '#7A4A00',
    danger: '#A61B1B',
  },
  'learningj-logo',
);

export function cloneTokens(tokens: RemoteThemeTokens): RemoteThemeTokens {
  return JSON.parse(JSON.stringify(tokens)) as RemoteThemeTokens;
}
