import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PRINT_SETTINGS,
  PAPER_SIZES,
  loadPrintSettings,
  receiptPageHeightMm,
  savePrintSettings,
} from '../receiptPrintSettings';

describe('настройки печати чека', () => {
  beforeEach(() => localStorage.clear());

  it('по умолчанию: автопечать включена, лента 58 мм', () => {
    expect(loadPrintSettings()).toEqual({ auto: true, paper: '58' });
    expect(DEFAULT_PRINT_SETTINGS).toEqual({ auto: true, paper: '58' });
  });

  it('сохраняются и читаются обратно', () => {
    savePrintSettings({ auto: false, paper: '80' });

    expect(loadPrintSettings()).toEqual({ auto: false, paper: '80' });
  });

  it('испорченное значение не ломает кассу', () => {
    for (const raw of ['{bad json', 'null', '"text"', '123', '[]', '{"paper":"999"}', '{"auto":"x","paper":null}']) {
      localStorage.setItem('kampa-receipt-printer', raw);
      const settings = loadPrintSettings();
      expect(Object.keys(PAPER_SIZES)).toContain(settings.paper);
      expect(typeof settings.auto).toBe('boolean');
    }
  });

  it('неизвестная ширина ленты заменяется на 58 мм, автопечать сохраняется', () => {
    localStorage.setItem('kampa-receipt-printer', JSON.stringify({ auto: false, paper: '999' }));

    expect(loadPrintSettings()).toEqual({ auto: false, paper: '58' });
  });

  it('недоступное хранилище: чтение и запись не бросают', () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(loadPrintSettings()).toEqual({ auto: true, paper: '58' });
    expect(() => savePrintSettings({ auto: true, paper: '80' })).not.toThrow();

    getItem.mockRestore();
    setItem.mockRestore();
  });

  it('у каждой ширины ленты есть число символов, ширина и шрифт', () => {
    for (const size of Object.values(PAPER_SIZES)) {
      expect(size.chars).toBeGreaterThanOrEqual(24);
      expect(size.chars).toBeLessThanOrEqual(64);
      expect(size.widthMm).toBeGreaterThan(0);
      expect(size.fontPt).toBeGreaterThan(0);
    }
    // Сервер принимает 24–64 символа: меньше или больше он заменит на 32.
    expect(PAPER_SIZES[58].chars).toBe(32);
  });
});

describe('высота страницы чека', () => {
  const lines = (count) => Array.from({ length: count }, (_, i) => `строка ${i}`).join('\n');

  it('растёт вместе с числом строк', () => {
    expect(receiptPageHeightMm(lines(60), '58')).toBeGreaterThan(receiptPageHeightMm(lines(30), '58'));
  });

  it('для обычного чека — десятки миллиметров, а не метры, как у «рулона» драйвера', () => {
    const height = receiptPageHeightMm(lines(25), '58');

    expect(height).toBeGreaterThan(40);
    expect(height).toBeLessThan(150);
  });

  it('есть нижняя и верхняя граница', () => {
    expect(receiptPageHeightMm('', '58')).toBe(40);
    expect(receiptPageHeightMm(null, '80')).toBe(40);
    expect(receiptPageHeightMm(lines(100000), '58')).toBe(1500);
  });

  it('лента 80 мм при том же числе строк выше: шрифт крупнее', () => {
    expect(receiptPageHeightMm(lines(40), '80')).toBeGreaterThan(receiptPageHeightMm(lines(40), '58'));
  });

  it('неизвестная лента считается как 58 мм; переводы строк Windows тоже считаются', () => {
    expect(receiptPageHeightMm(lines(30), '999')).toBe(receiptPageHeightMm(lines(30), '58'));
    expect(receiptPageHeightMm('a\r\nb\r\nc', '58')).toBe(receiptPageHeightMm('a\nb\nc', '58'));
  });

  it('у каждой ленты есть ширина страницы в мм', () => {
    expect(PAPER_SIZES[58].pageMm).toBe(58);
    expect(PAPER_SIZES[80].pageMm).toBe(80);
  });
});
