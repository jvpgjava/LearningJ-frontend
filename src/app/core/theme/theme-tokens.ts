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
 * fallback local do contrato de temas (C08): o escuro espelha o seed
 * JJNex do backend; tokens remotos validados substituem estes valores
 * via custom properties, e qualquer inválido volta para cá.
 */
export const JJNEX_THEME_TOKENS: Readonly<Record<EffectiveTheme, Readonly<ThemeTokens>>> = {
  dark: {
    bg: '#050d1f',
    surface: '#0a1830',
    surfaceRaised: '#0e2142',
    header: '#050d1f',
    border: '#1e3a5f',
    borderStrong: '#3d6a96',
    text: '#ffffff',
    textMuted: '#c7d8f2',
    primary: '#38bdf8',
    primaryHover: '#7dd3fc',
    onPrimary: '#050d1f',
    accent: '#22d3ee',
    success: '#4ade80',
    successBg: '#0a2e22',
    warning: '#fbbf24',
    warningBg: '#33270a',
    danger: '#f87171',
    dangerBg: '#3a1620',
    dangerBtn: '#b4232e',
    onDanger: '#ffffff',
    focus: '#7dd3fc',
    skeleton: '#12294d',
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
