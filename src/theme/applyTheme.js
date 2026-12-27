import { getPalette, normalizeTheme } from './palette';

// Ставит тему на <html>: от атрибута зависят CSS-переменные в themes.scss.
// Первый раз то же самое делает короткий скрипт в index.html — до загрузки
// бандла, иначе тёмная тема моргала бы светлым экраном.
export const applyTheme = (mode) => {
  const theme = normalizeTheme(mode);
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', getPalette(theme).bgCard);
};
