// Печать этикеток со штрихкодом на принтере этикеток (через агент печати на кассе).
import { sendLabelToPrintAgent } from './receiptPrintAgent';

// Столько этикеток агент печатает за один запрос (больше — ошибка).
export const MAX_LABELS = 200;

/** Сколько этикеток печатать по количеству прихода: целое от 1 до MAX_LABELS. */
export const labelsCountFor = (quantity) => {
  const count = Math.ceil(Number(quantity));

  if (!Number.isFinite(count) || count < 1) return 1;
  return Math.min(count, MAX_LABELS);
};

/** Приводит число копий из поля ввода к допустимому виду (1..MAX_LABELS). */
export const normalizeCopies = (value) => {
  const count = Math.trunc(Number(value));

  if (!Number.isFinite(count) || count < 1) return 1;
  return Math.min(count, MAX_LABELS);
};

/**
 * Печатает этикетки товара. Всегда возвращает результат (не бросает):
 * { ok: true, copies, barcodeDrawn } или { ok: false, reason, detail?, status? }.
 */
export const printProductLabels = async ({ name, price, barcode, copies = 1 }) => {
  const code = String(barcode || '').trim();
  if (!code) return { ok: false, reason: 'no-barcode' };

  const amount = normalizeCopies(copies);
  const result = await sendLabelToPrintAgent({
    name: String(name || '').trim().slice(0, 120) || code,
    price: String(price ?? '').trim() || '0',
    barcode: code,
    copies: amount,
  });

  if (!result.ok) return result;

  return { ok: true, copies: amount, barcodeDrawn: result.data?.barcode_drawn !== false };
};

/** Сообщение для кассира по результату печати: { type: 'success' | 'warning' | 'error', text }. */
export const describeLabelResult = (result) => {
  if (result.ok) {
    return result.barcodeDrawn
      ? { type: 'success', text: `Напечатано этикеток: ${result.copies}` }
      : {
          type: 'warning',
          text: 'Этикетки напечатаны, но штрихкод не EAN-13: он напечатан числом, без полос',
        };
  }

  if (result.reason === 'no-barcode') {
    return { type: 'warning', text: 'У товара нет штрихкода — этикетку напечатать нельзя' };
  }
  if (result.reason === 'unreachable') {
    return { type: 'warning', text: 'Агент печати не запущен — этикетки не напечатаны' };
  }
  if (result.status === 503) {
    return { type: 'warning', text: 'В агенте печати не настроен принтер этикеток' };
  }

  return { type: 'error', text: result.detail || 'Не удалось напечатать этикетку' };
};
