export type ThemeMode = 'LIGHT' | 'DARK';
export type ThemeKind = 'BASE' | 'SEASONAL' | 'CAMPAIGN';
export type ThemeStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type FontFamily =
  'INTER' | 'ROBOTO' | 'OPEN_SANS' | 'LATO' | 'SOURCE_SERIF' | 'JETBRAINS_MONO';
export type Density = 'COMPACT' | 'COMFORTABLE';
export type MotionEasing = 'LINEAR' | 'EASE_IN' | 'EASE_OUT' | 'EASE_IN_OUT';
export type AssetKey = 'LOGO' | 'HERO_PATTERN' | 'SEASONAL_BADGE';

export interface ThemeColors {
  background: string;
  surface: string;
  text: string;
  mutedText: string;
  primary: string;
  onPrimary: string;
  accent: string;
  border: string;
  success: string;
  warning: string;
  danger: string;
}

export interface ThemeAsset {
  key: AssetKey;
  assetId: string;
}

export interface RemoteThemeTokens {
  colors: ThemeColors;
  typography: {
    fontFamily: FontFamily;
    baseFontSizePx: number;
    scaleRatio: number;
    headingWeight: number;
  };
  spacing: { unitPx: number; density: Density };
  radius: { smallPx: number; mediumPx: number; largePx: number };
  motion: { enabled: boolean; durationMs: number; easing: MotionEasing };
  assets: readonly ThemeAsset[];
}

export interface ActiveTheme {
  slug: string;
  name: string;
  kind: ThemeKind;
  version: number;
  mode: ThemeMode;
  tokens: RemoteThemeTokens;
  seasonal: boolean;
  scheduleDisplayTimezone: string | null;
}

export interface ThemePreference {
  seasonalEnabled: boolean;
  reducedMotion: boolean;
  preferredMode: ThemeMode;
}

export interface ThemeSummary {
  id: string;
  slug: string;
  name: string;
  kind: ThemeKind;
  status: ThemeStatus;
  priority: number;
  currentVersion: number;
  publishedVersion: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ThemeVersion {
  version: number;
  changeNote: string | null;
  createdAt: string;
}

export interface ThemeSchedule {
  id: string;
  themeId: string;
  startsAt: string;
  endsAt: string;
  displayTimezone: string;
  priority: number;
  active: boolean;
}

export interface ContrastReport {
  textOnBackground: number;
  mutedOnBackground: number;
  onPrimaryOnPrimary: number;
  primaryOnBackground: number;
  accentOnBackground: number;
}

export interface ThemePreview {
  tokensLight: RemoteThemeTokens | null;
  tokensDark: RemoteThemeTokens | null;
  contrastLight: ContrastReport | null;
  contrastDark: ContrastReport | null;
}

export interface ThemeDocument {
  schemaVersion: 1;
  slug: string;
  name: string;
  kind: ThemeKind;
  priority: number;
  tokensLight: RemoteThemeTokens | null;
  tokensDark: RemoteThemeTokens | null;
}

export interface ThemeCreateRequest {
  slug: string;
  name: string;
  kind: ThemeKind;
  priority: number;
  tokensLight: RemoteThemeTokens | null;
  tokensDark: RemoteThemeTokens | null;
  changeNote: string | null;
}

export interface ThemeUpdateRequest {
  name: string | null;
  kind: ThemeKind | null;
  priority: number;
}

export interface ThemeVersionRequest {
  tokensLight: RemoteThemeTokens | null;
  tokensDark: RemoteThemeTokens | null;
  changeNote: string | null;
}

export interface ThemeScheduleRequest {
  startsAt: string;
  endsAt: string;
  displayTimezone: string;
  priority: number;
}

export const FONT_FAMILIES: readonly FontFamily[] = [
  'INTER',
  'ROBOTO',
  'OPEN_SANS',
  'LATO',
  'SOURCE_SERIF',
  'JETBRAINS_MONO',
];

export const FONT_LABELS: Readonly<Record<FontFamily, string>> = {
  INTER: 'Inter',
  ROBOTO: 'Roboto',
  OPEN_SANS: 'Open Sans',
  LATO: 'Lato',
  SOURCE_SERIF: 'Source Serif',
  JETBRAINS_MONO: 'JetBrains Mono',
};

export const THEME_KIND_LABELS: Readonly<Record<ThemeKind, string>> = {
  BASE: 'Base',
  SEASONAL: 'Sazonal',
  CAMPAIGN: 'Campanha',
};

export const THEME_STATUS_LABELS: Readonly<Record<ThemeStatus, string>> = {
  DRAFT: 'Rascunho',
  PUBLISHED: 'Publicado',
  ARCHIVED: 'Arquivado',
};

export const COLOR_KEYS: readonly (keyof ThemeColors)[] = [
  'background',
  'surface',
  'text',
  'mutedText',
  'primary',
  'onPrimary',
  'accent',
  'border',
  'success',
  'warning',
  'danger',
];

export const COLOR_LABELS: Readonly<Record<keyof ThemeColors, string>> = {
  background: 'Fundo',
  surface: 'Superfície',
  text: 'Texto',
  mutedText: 'Texto secundário',
  primary: 'Primária',
  onPrimary: 'Texto sobre primária',
  accent: 'Destaque',
  border: 'Borda',
  success: 'Sucesso',
  warning: 'Aviso',
  danger: 'Perigo',
};
