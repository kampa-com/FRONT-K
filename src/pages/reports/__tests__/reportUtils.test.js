import { describe, expect, it, vi } from 'vitest';
import {
  cleanParams,
  downloadBlob,
  formatMoney,
  getBlockCount,
  getBlockResults,
  getItemValue,
  getPaginatedBlock,
  getPeriodParams,
  getSummaryValue,
  monthStart,
  toList,
  toNumber,
} from '../reportUtils';

describe('reportUtils — общий разбор отчётов', () => {
  it('toList понимает все форматы ответа бэкенда', () => {
    expect(toList([1, 2])).toEqual([1, 2]);
    expect(toList({ results: [1] })).toEqual([1]);
    expect(toList({ items: [2] })).toEqual([2]);
    expect(toList({ data: [3] })).toEqual([3]);
    expect(toList(undefined)).toEqual([]);
  });

  it('getPaginatedBlock нормализует блок отчёта', () => {
    expect(getPaginatedBlock({ receivables: [{ id: 1 }] }, 'receivables')).toEqual({
      count: 1,
      next: null,
      previous: null,
      results: [{ id: 1 }],
    });
    expect(getPaginatedBlock({}, 'receivables').results).toEqual([]);
  });

  it('getBlockResults и getBlockCount работают с запасными ключами', () => {
    const data = { payables: { count: 7, results: [{ id: 2 }] }, extra: [{ id: 3 }] };

    expect(getBlockResults(data, 'payables')).toEqual([{ id: 2 }]);
    expect(getBlockCount(data, 'payables')).toBe(7);
    expect(getBlockResults(data, 'missing', ['extra'])).toEqual([{ id: 3 }]);
    expect(getBlockCount(data, 'missing', 42)).toBe(42);
  });

  it('getSummaryValue берёт значение из summary или из корня', () => {
    expect(getSummaryValue({ summary: { total: 10 } }, ['total'])).toBe(10);
    expect(getSummaryValue({ total_income: 5 }, ['income', 'total_income'])).toBe(5);
    expect(getSummaryValue({}, ['income'], 0)).toBe(0);
    // null не должен считаться найденным значением
    expect(getSummaryValue({ income: null }, ['income'], 3)).toBe(3);
  });

  it('getItemValue поддерживает вложенные пути и запасные поля', () => {
    const item = { cashbox: { name: 'Основная' }, amount: 0, note: '' };

    expect(getItemValue(item, ['cashbox.name'])).toBe('Основная');
    expect(getItemValue(item, ['amount'])).toBe(0);
    // Пустая строка — не значение, идём дальше по списку
    expect(getItemValue(item, ['note', 'cashbox.name'])).toBe('Основная');
    expect(getItemValue(item, ['missing'])).toBe('-');
  });

  it('параметры периода и очистка пустых значений', () => {
    expect(getPeriodParams({ period: 'month' })).toEqual({ period: 'month' });
    expect(getPeriodParams({ start_date: '2026-07-01', end_date: '2026-07-31' })).toEqual({
      start_date: '2026-07-01',
      end_date: '2026-07-31',
    });
    expect(cleanParams({ a: 1, b: '', c: null, d: undefined })).toEqual({ a: 1 });
  });

  it('форматирование денег и чисел', () => {
    const nbsp = String.fromCharCode(160);
    expect(formatMoney('1000')).toBe(`1${nbsp}000,00 KGS`);
    // Копейки не теряются: без minimumFractionDigits суммы в отчётах
    // расходились с документами (1 234,5 вместо 1 234,50).
    expect(formatMoney('1234.5')).toBe(`1${nbsp}234,50 KGS`);
    expect(toNumber(undefined)).toBe(0);
    expect(monthStart()).toMatch(/^\d{4}-\d{2}-01$/);
  });

  it('downloadBlob создаёт и убирает ссылку на файл', () => {
    const createObjectURL = vi.fn(() => 'blob:test');
    const revokeObjectURL = vi.fn();
    window.URL.createObjectURL = createObjectURL;
    window.URL.revokeObjectURL = revokeObjectURL;
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    downloadBlob(new Blob(['x']), 'report.xlsx');

    expect(createObjectURL).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:test');
    // Временная ссылка не должна оставаться в DOM
    expect(document.querySelector('a[download]')).toBeNull();
  });
});
