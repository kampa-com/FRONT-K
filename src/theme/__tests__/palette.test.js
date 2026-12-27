import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cwd } from 'node:process';
import { describe, expect, it } from 'vitest';
import { getAntdTheme } from '../antdTheme';
import { applyTheme } from '../applyTheme';
import { PALETTES, normalizeTheme } from '../palette';

const scss = readFileSync(resolve(cwd(), 'src/assets/styles/themes.scss'), 'utf8');
const [lightCss, darkCss] = scss.split(":root[data-theme='dark']");
const readVars = (css) =>
  Object.fromEntries([...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]));
const VARS = { light: readVars(lightCss), dark: readVars(darkCss) };
const toKebab = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

describe('темы оформления', () => {
  it.each(['light', 'dark'])('палитра JS совпадает с CSS-переменными: %s', (mode) => {
    Object.entries(PALETTES[mode]).forEach(([name, value]) => {
      expect(`${name}: ${VARS[mode][toKebab(name)]}`).toBe(`${name}: ${value}`);
    });
  });

  it('обе темы задают один и тот же набор переменных', () => {
    expect(Object.keys(VARS.dark).sort()).toEqual(Object.keys(VARS.light).sort());
  });

  it('неизвестное значение из localStorage — светлая тема', () => {
    expect(normalizeTheme('undefined')).toBe('light');
    expect(getAntdTheme(null)).toBe(getAntdTheme('light'));
  });

  it('applyTheme ставит атрибут на <html>', () => {
    applyTheme('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    applyTheme('light');
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});
