export type EffectiveTheme = 'light' | 'dark';

export interface ThemeTokens {
  bg: string;
  surface: string;
  surfaceRaised: string;
  header: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryHover: string;
  onPrimary: string;
  accent: string;
  success: string;
  successBg: string;
  warning: string;
  warningBg: string;
  danger: string;
  dangerBg: string;
  dangerBtn: string;
  onDanger: string;
  focus: string;
  skeleton: string;
}

/**
 * Tokens da identidade JJNex (azul-marinho escuro, azul claro/ciano e
 * branco), espelhados nas custom properties de src/styles.css. É o
 * fallback local enquanto o contrato de temas do backend (C08) não
 * existe; quando ele chegar, os valores remotos devem ser validados
 * contra estas chaves antes de substituir qualquer token.
 */
export const JJNEX_THEME_TOKENS: Readonly<Record<EffectiveTheme, Readonly<ThemeTokens>>> = {
  dark: {
    bg: '#04101f',
    surface: '#071a30',
    surfaceRaised: '#0a2340',
    header: '#051627',
    border: '#1d3d5f',
    borderStrong: '#3d6a96',
    text: '#ffffff',
    textMuted: '#c3d5e8',
    primary: '#38bdf8',
    primaryHover: '#7dd3fc',
    onPrimary: '#04263d',
    accent: '#7dd3fc',
    success: '#6ee7a8',
    successBg: '#0a2e22',
    warning: '#ffd166',
    warningBg: '#33270a',
    danger: '#ffb4b4',
    dangerBg: '#3a1620',
    dangerBtn: '#b4232e',
    onDanger: '#ffffff',
    focus: '#7dd3fc',
    skeleton: '#12304f',
  },
  light: {
    bg: '#f2f7fc',
    surface: '#e6f0f8',
    surfaceRaised: '#ffffff',
    header: '#ffffff',
    border: '#b9d0e4',
    borderStrong: '#5b7d9c',
    text: '#071a2e',
    textMuted: '#3d5a73',
    primary: '#0369a1',
    primaryHover: '#075985',
    onPrimary: '#ffffff',
    accent: '#0284c7',
    success: '#146c2e',
    successBg: '#e3f2e7',
    warning: '#7a4a00',
    warningBg: '#fff3d6',
    danger: '#a61b1b',
    dangerBg: '#fbe7e7',
    dangerBtn: '#8f1d1d',
    onDanger: '#ffffff',
    focus: '#0369a1',
    skeleton: '#d7e5f1',
  },
};

export const DEFAULT_THEME: EffectiveTheme = 'dark';
