import { describe, expect, it } from 'vitest';
import { RECEIPT_CHARS, buildTestReceipt } from '../receiptPrintSettings';

describe('параметры чека 80 мм', () => {
  it('строка чека укладывается в 48 знаков шрифта A с запасом', () => {
    expect(RECEIPT_CHARS).toBe(42);
    expect(RECEIPT_CHARS).toBeLessThanOrEqual(48);
    // Сервер принимает 24–64 символа: иначе заменит на 32.
    expect(RECEIPT_CHARS).toBeGreaterThanOrEqual(24);
    expect(RECEIPT_CHARS).toBeLessThanOrEqual(64);
  });
});

describe('тестовый чек', () => {
  it('ни одна строка не длиннее ширины чека', () => {
    for (const line of buildTestReceipt().split('\n')) {
      expect(line.length).toBeLessThanOrEqual(RECEIPT_CHARS);
    }
  });

  it('содержит линейку по ширине строки, заголовок и время', () => {
    const text = buildTestReceipt();

    expect(text).toContain('ТЕСТ ПЕЧАТИ');
    expect(text).toContain('Принтер работает');
    expect(text).toContain('1234567890'.repeat(4) + '12');
    expect(text).toMatch(/\d{2}\.\d{2}\.\d{4}/);
  });

  it('заканчивается пустыми строками — запас перед отрезкой', () => {
    expect(buildTestReceipt().endsWith('\n\n')).toBe(true);
    expect(buildTestReceipt().split('\n').slice(-2)).toEqual(['', '']);
  });
});
