import { describe, expect, it, vi } from 'vitest';
import { openInvoicePrintWindow, printInvoice } from '@utils/invoicePrint';

const createPrintWindow = () => {
  const written = [];
  return {
    written,
    document: {
      open: vi.fn(),
      write: vi.fn((html) => written.push(html)),
      close: vi.fn(),
    },
    focus: vi.fn(),
    print: vi.fn(),
  };
};

const SALE_INVOICE = {
  __documentType: 'sale',
  number: 'S-1042',
  date: '2026-07-29',
  company: { name: 'ОсОО КАМПА', inn: '1234567890' },
  customer_name: 'Айбек <Оптовик>',
  items: [
    { product_name: 'Вода 0.5', unit: 'шт', quantity: 12, price: '35.00', total: '420.00' },
    { product_name: 'Сок 1л', unit: 'шт', quantity: 2, price: '110.00', total: '220.00' },
  ],
  total_amount: '640.00',
  paid_amount: '400.00',
  note: 'доставить до 18:00',
};

describe('Печать накладной', () => {
  it('печатает накладную продажи со всеми позициями и итогами', () => {
    const printWindow = createPrintWindow();
    vi.useFakeTimers();

    printInvoice(SALE_INVOICE, printWindow);

    const [html] = printWindow.written;
    expect(html).toContain('S-1042');
    expect(html).toContain('Вода 0.5');
    expect(html).toContain('Сок 1л');
    expect(html).toContain('640');
    expect(html).toContain('доставить до 18:00');
    expect(html).toContain('ОсОО КАМПА');
    expect(printWindow.document.close).toHaveBeenCalled();

    // Печать вызывается после отрисовки, а не синхронно
    expect(printWindow.print).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(printWindow.print).toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('экранирует пользовательский текст (защита от инъекции в разметку)', () => {
    const printWindow = createPrintWindow();
    printInvoice({ ...SALE_INVOICE, note: '<script>alert(1)</script>' }, printWindow);

    const [html] = printWindow.written;
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
    // Имя клиента с угловыми скобками тоже не должно ломать вёрстку
    expect(html).toContain('Айбек &lt;Оптовик&gt;');
  });

  it('накладная закупки печатается без клиентских полей', () => {
    const printWindow = createPrintWindow();
    const base = { ...SALE_INVOICE, customer_name: undefined };
    printInvoice({ ...base, __documentType: 'purchase', supplier_name: 'ОсОО Поставщик' }, printWindow);

    expect(printWindow.written[0]).toContain('ОсОО Поставщик');
    expect(printWindow.written[0]).toContain('Приходная накладная');
    expect(printWindow.written[0]).not.toContain('Айбек');
  });

  it('пустая накладная не роняет печать', () => {
    const printWindow = createPrintWindow();
    expect(() => printInvoice({}, printWindow)).not.toThrow();
    expect(printWindow.written[0]).toContain('<html');
  });

  it('блокировка всплывающих окон даёт понятную ошибку', () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    expect(() => openInvoicePrintWindow()).toThrow('Не удалось открыть окно печати');
  });

  it('открывает окно-заглушку до готовности накладной', () => {
    const printWindow = createPrintWindow();
    vi.spyOn(window, 'open').mockReturnValue(printWindow);

    const result = openInvoicePrintWindow();

    expect(result).toBe(printWindow);
    expect(printWindow.written[0]).toContain('Формирование накладной');
  });
});
