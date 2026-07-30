import { describe, expect, it } from 'vitest';
import {
  buildBalanceCsv,
  buildBalanceGroups,
  buildCashboxRows,
  buildFlowSeries,
  buildMethodRows,
  buildSourceRows,
  formatAmount,
  formatPercent,
  formatSignedAmount,
  getCurrencies,
  getGroupTotals,
  shiftDate,
  sumGroupTotals,
  toNumber,
} from '../financeUtils';

const cashboxes = [
  { id: 1, name: 'Основная касса', type: 'cash', currency: 'KGS', balance: '15000.00', is_active: true },
  { id: 2, name: 'Расчётный счёт', type: 'bank', currency: 'KGS', balance: '40000.00', is_active: true },
];

const transactions = [
  { id: 1, date: '2026-07-02', cashbox: 1, direction: 'in', amount: '10000', source_type: 'payment' },
  { id: 2, date: '2026-07-03', cashbox: 1, direction: 'out', amount: '3000', source_type: 'employee_salary' },
  { id: 3, date: '2026-07-10', cashbox: 2, direction: 'in', amount: '25000', source_type: 'payment' },
  { id: 4, date: '2026-07-11', cashbox: 2, direction: 'out', amount: '5000', source_type: 'sale_expense' },
];

const rowById = (rows, id) => rows.find((row) => row.id === String(id));

describe('остатки по кассам', () => {
  it('считает остаток на конец от текущего баланса за вычетом движений после периода', () => {
    const rows = buildCashboxRows({
      cashboxes,
      transactions,
      laterTransactions: [{ date: '2026-08-01', cashbox: 1, direction: 'in', amount: '2000' }],
    });

    const cash = rowById(rows, 1);
    expect(cash.closing).toBe(13000); // 15000 − 2000 (приход уже после периода)
    expect(cash.opening).toBe(6000); // 13000 − (10000 − 3000)
    expect(cash.operations).toBe(2);

    const bank = rowById(rows, 2);
    expect(bank.closing).toBe(40000);
    expect(bank.opening).toBe(20000);
  });

  it('без движений после периода остаток на конец равен текущему балансу', () => {
    const rows = buildCashboxRows({ cashboxes, transactions, laterTransactions: [] });
    expect(rowById(rows, 1).closing).toBe(15000);
  });

  it('показывает кассу из движений, которой нет в справочнике', () => {
    const rows = buildCashboxRows({
      cashboxes: [],
      transactions: [{ date: '2026-07-12', cashbox: 9, cashbox_name: 'Удалённая', direction: 'in', amount: '700' }],
    });

    expect(rows[0]).toMatchObject({ name: 'Удалённая', isKnown: false, type: 'other', income: 700 });
  });

  it('движение без кассы попадает в отдельную строку', () => {
    const rows = buildCashboxRows({
      cashboxes: [],
      transactions: [{ date: '2026-07-12', direction: 'out', amount: '100' }],
    });

    expect(rows[0]).toMatchObject({ key: 'unassigned', name: 'Без кассы', expense: 100 });
  });

  it('группирует на нал / безнал и считает итоги', () => {
    const groups = buildBalanceGroups(buildCashboxRows({ cashboxes, transactions }));
    const totals = sumGroupTotals(groups);

    expect(groups.map((group) => group.key)).toEqual(['cash', 'bank']);
    expect(getGroupTotals(groups, 'cash')).toMatchObject({ income: 10000, expense: 3000, closing: 15000 });
    expect(getGroupTotals(groups, 'bank')).toMatchObject({ income: 25000, expense: 5000, closing: 40000 });
    expect(totals).toMatchObject({ income: 35000, expense: 8000, closing: 55000, operations: 4 });
    // Группы без касс не показываем
    expect(getGroupTotals(groups, 'other')).toMatchObject({ closing: 0 });
  });

  it('собирает список валют для предупреждения о мультивалютности', () => {
    const rows = buildCashboxRows({
      cashboxes: [...cashboxes, { id: 3, name: 'USD', type: 'bank', currency: 'USD', balance: '100' }],
      transactions: [],
    });

    expect(getCurrencies(rows).sort()).toEqual(['KGS', 'USD']);
  });

  it('пустые данные дают пустой отчёт, а не падение', () => {
    expect(buildCashboxRows({})).toEqual([]);
    expect(buildBalanceGroups([])).toEqual([]);
    expect(sumGroupTotals([])).toMatchObject({ opening: 0, closing: 0 });
  });
});

describe('разрезы оборотов', () => {
  it('считает нал/безнал по способам оплаты и сортирует по обороту', () => {
    const rows = buildMethodRows([
      { method: 'cash', direction: 'in', amount: '10000' },
      { method: 'bank_transfer', direction: 'in', amount: '25000' },
      { method: 'card', direction: 'out', amount: '1500' },
      { method: undefined, direction: 'out', amount: '100' },
    ]);

    expect(rows.map((row) => row.key)).toEqual(['bank_transfer', 'cash', 'card', 'other']);
    expect(rows[0]).toMatchObject({ label: 'Банковский перевод', income: 25000, net: 25000 });
    expect(rows[2]).toMatchObject({ label: 'Карта', expense: 1500, net: -1500 });
    expect(rows[3].label).toBe('Другое');
  });

  it('группирует движения по источникам', () => {
    const rows = buildSourceRows(transactions);

    expect(rows.map((row) => row.key)).toEqual(['sale_expense', 'employee_salary', 'payment']);
    expect(rows.find((row) => row.key === 'payment')).toMatchObject({
      label: 'Платежи по документам',
      income: 35000,
      operations: 2,
    });
  });

  it('отрицательные суммы в данных не ломают знак оборота', () => {
    const rows = buildMethodRows([{ method: 'cash', direction: 'out', amount: '-500' }]);
    expect(rows[0].expense).toBe(500);
  });
});

describe('динамика движения денег', () => {
  it('короткий период разбивает по дням и ведёт накопленный остаток', () => {
    const { points, granularity } = buildFlowSeries(transactions, {
      dateFrom: '2026-07-01',
      dateTo: '2026-07-31',
      openingBalance: 26000,
    });

    expect(granularity).toBe('day');
    expect(points).toHaveLength(31);
    expect(points[0]).toMatchObject({ label: '01.07', income: 0, balance: 26000 });
    expect(points.at(-1).balance).toBe(26000 + 35000 - 8000);
  });

  it('длинный период группирует по месяцам', () => {
    const { points, granularity } = buildFlowSeries(transactions, {
      dateFrom: '2026-01-01',
      dateTo: '2026-12-31',
      openingBalance: 0,
    });

    expect(granularity).toBe('month');
    expect(points).toHaveLength(12);
    expect(points[6]).toMatchObject({ label: '07.2026', income: 35000, expense: 8000 });
  });

  it('пустой период не ломает график', () => {
    expect(buildFlowSeries([], { dateFrom: '2026-07-05', dateTo: '2026-07-01' }).points).toEqual([]);
  });
});

describe('форматирование и CSV', () => {
  it('форматирует суммы, знак и доли', () => {
    expect(formatAmount('1234.5', 'KGS')).toBe(`1\u00a0234,5 KGS`);
    expect(formatSignedAmount(500)).toBe('+500 KGS');
    expect(formatSignedAmount(-500)).toBe('-500 KGS');
    expect(formatPercent(25, 100)).toBe('25.0 %');
    expect(formatPercent(25, 0)).toBe('—');
    expect(toNumber('не число')).toBe(0);
  });

  it('сдвигает дату через границу месяца', () => {
    expect(shiftDate('2026-07-31', 1)).toBe('2026-08-01');
    expect(shiftDate('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('CSV содержит BOM, подытоги групп и общий итог', () => {
    const groups = buildBalanceGroups(buildCashboxRows({ cashboxes, transactions }));
    const csv = buildBalanceCsv({
      groups,
      totals: sumGroupTotals(groups),
      dateFrom: '2026-07-01',
      dateTo: '2026-07-31',
    });

    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('Итого · Наличные');
    expect(csv).toContain('Итого · Безналичные');
    expect(csv).toContain('Всего;;;28000,00;35000,00;8000,00;27000,00;55000,00;4');
    // Разделитель — точка с запятой, десятичный — запятая (для Excel RU)
    expect(csv.split('\r\n')[2].split(';')).toHaveLength(9);
  });
});
