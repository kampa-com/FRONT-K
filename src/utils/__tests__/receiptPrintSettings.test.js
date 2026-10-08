import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PRINT_SETTINGS,
  PAPER_SIZES,
  loadPrintSettings,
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
