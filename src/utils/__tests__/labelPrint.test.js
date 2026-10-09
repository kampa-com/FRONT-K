import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_LABELS,
  describeLabelResult,
  labelsCountFor,
  normalizeCopies,
  printProductLabels,
} from '../labelPrint';
import { jsonOk, mockFetch } from '@/test/apiHarness';

describe('labelsCountFor — этикеток по количеству прихода', () => {
  it.each([
    [5, 5],
    ['5', 5],
    [2.1, 3],
    [0.4, 1],
    [1, 1],
  ])('приход %s -> %s шт.', (quantity, expected) => {
    expect(labelsCountFor(quantity)).toBe(expected);
  });

  it.each([[0], [-3], [''], [null], [undefined], ['abc'], [NaN], [Infinity]])(
    'мусор %s -> 1 этикетка',
    (quantity) => {
      expect(labelsCountFor(quantity)).toBe(1);
    }
  );

  it('не больше предела агента', () => {
    expect(labelsCountFor(100000)).toBe(MAX_LABELS);
  });
});

describe('normalizeCopies', () => {
  it('приводит ввод к целому от 1 до предела', () => {
    expect(normalizeCopies(3.9)).toBe(3);
    expect(normalizeCopies('7')).toBe(7);
    expect(normalizeCopies(0)).toBe(1);
    expect(normalizeCopies(-5)).toBe(1);
    expect(normalizeCopies(null)).toBe(1);
    expect(normalizeCopies('x')).toBe(1);
    expect(normalizeCopies(10 ** 6)).toBe(MAX_LABELS);
  });
});

describe('printProductLabels', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('без штрихкода не обращается к агенту', async () => {
    const { calls } = mockFetch(async () => jsonOk({ ok: true }));

    for (const barcode of ['', '   ', null, undefined]) {
      expect(await printProductLabels({ name: 'Платье', price: '3000', barcode })).toEqual({
        ok: false,
        reason: 'no-barcode',
      });
    }
    expect(calls).toHaveLength(0);
  });

  it('отправляет название, цену, штрихкод и число копий', async () => {
    const { calls } = mockFetch(async () => jsonOk({ ok: true, copies: 3, barcode_drawn: true }));

    const result = await printProductLabels({
      name: ' Футболка Basic ',
      price: '1450.00',
      barcode: ' 2110000001360 ',
      copies: 3,
    });

    expect(result).toEqual({ ok: true, copies: 3, barcodeDrawn: true });
    expect(calls[0].url.origin).toBe('http://127.0.0.1:9101');
    expect(calls[0].pathname).toBe('/label');
    expect(calls[0].headers['x-kampa-print']).toBe('1');
    expect(calls[0].body).toEqual({
      name: 'Футболка Basic',
      price: '1450.00',
      barcode: '2110000001360',
      copies: 3,
    });
  });

  it('длинное название обрезается до 120 знаков, копии приводятся к допустимым', async () => {
    const { calls } = mockFetch(async () => jsonOk({ ok: true }));

    await printProductLabels({ name: 'я'.repeat(300), price: 10, barcode: '4006381333931', copies: 5000 });

    expect(calls[0].body.name).toHaveLength(120);
    expect(calls[0].body.price).toBe('10');
    expect(calls[0].body.copies).toBe(MAX_LABELS);
  });

  it('пустое название заменяется штрихкодом, пустая цена нулём', async () => {
    const { calls } = mockFetch(async () => jsonOk({ ok: true }));

    await printProductLabels({ name: '', price: null, barcode: '4006381333931' });

    expect(calls[0].body).toMatchObject({ name: '4006381333931', price: '0', copies: 1 });
  });

  it('агент не запущен: возвращает unreachable без исключения', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }));

    expect(await printProductLabels({ name: 'a', price: '1', barcode: '1' })).toEqual({
      ok: false,
      reason: 'unreachable',
    });
  });

  it('агент без принтера этикеток: статус 503 сохраняется', async () => {
    mockFetch(async () => jsonOk({ error: 'Принтер этикеток не настроен' }, 503));

    const result = await printProductLabels({ name: 'a', price: '1', barcode: '1' });

    expect(result).toMatchObject({ ok: false, reason: 'agent-error', status: 503 });
  });

  it('штрихкод не EAN-13: помечает, что полос нет', async () => {
    mockFetch(async () => jsonOk({ ok: true, barcode_drawn: false }));

    expect(await printProductLabels({ name: 'a', price: '1', barcode: 'ABC-1' })).toMatchObject({
      ok: true,
      barcodeDrawn: false,
    });
  });
});

describe('describeLabelResult', () => {
  it('успех', () => {
    expect(describeLabelResult({ ok: true, copies: 4, barcodeDrawn: true })).toEqual({
      type: 'success',
      text: 'Напечатано этикеток: 4',
    });
  });

  it('штрихкод напечатан числом — предупреждение', () => {
    expect(describeLabelResult({ ok: true, copies: 1, barcodeDrawn: false }).type).toBe('warning');
  });

  it('понятные тексты для типичных сбоев', () => {
    expect(describeLabelResult({ ok: false, reason: 'no-barcode' }).text).toMatch(/нет штрихкода/);
    expect(describeLabelResult({ ok: false, reason: 'unreachable' }).text).toMatch(/Агент печати не запущен/);
    expect(describeLabelResult({ ok: false, reason: 'agent-error', status: 503 }).text).toMatch(/принтер этикеток/);
  });

  it('текст ошибки агента показывается как есть, иначе общее сообщение', () => {
    expect(describeLabelResult({ ok: false, reason: 'agent-error', status: 500, detail: 'Нет бумаги' })).toEqual({
      type: 'error',
      text: 'Нет бумаги',
    });
    expect(describeLabelResult({ ok: false, reason: 'agent-error', status: 500 }).text).toBe(
      'Не удалось напечатать этикетку'
    );
  });
});
