// Цвета для JS-потребителей: antd и recharts не умеют считать оттенки от
// CSS-переменных, им нужны сами значения. Держим в паре с
// src/assets/styles/themes.scss — совпадение проверяет тест palette.test.js.
export const PALETTES = {
  light: {
    primary: '#1d4ed8',
    primaryHover: '#1e40af',
    success: '#0a6b48',
    danger: '#b8262f',
    warning: '#855300',
    info: '#1f5aa6',
    border: '#d9e0e7',
    borderStrong: '#bcc6d0',
    bgBody: '#f3f5f8',
    bgCard: '#ffffff',
    bgMuted: '#eaeef2',
    bgElevated: '#ffffff',
    textPrimary: '#14202e',
    textSecondary: '#445160',
    textMuted: '#5c6875',
  },
  dark: {
    primary: '#7aa2ff',
    primaryHover: '#93b4ff',
    success: '#34d399',
    danger: '#f87171',
    warning: '#fbbf24',
    info: '#5b93db',
    border: '#2a2e33',
    borderStrong: '#5a6169',
    bgBody: '#0d0f12',
    bgCard: '#15181d',
    bgMuted: '#21262c',
    bgElevated: '#1b1f24',
    textPrimary: '#e6e1d6',
    textSecondary: '#b7bdc6',
    textMuted: '#8b929b',
  },
};

// В localStorage может лежать что угодно — неизвестное значение считаем светлой темой.
export const normalizeTheme = (mode) => (mode === 'dark' ? 'dark' : 'light');

export const getPalette = (mode) => PALETTES[normalizeTheme(mode)];
