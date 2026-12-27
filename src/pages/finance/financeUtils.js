// Агрегация финансовой сводки: остатки по кассам, разрез нал/безнал,
// обороты по способам оплаты и источникам движений.
// Все расчёты — чистые функции, чтобы страница осталась презентационной.

import { currencyLabel } from '@/utils/formatters';

export const CASHBOX_TYPE_LABELS = {
  cash: 'Наличные',
  bank: 'Безналичные',
};

export const PAYMENT_METHOD_LABELS = {
  cash: 'Наличные',
  bank_transfer: 'Банковский перевод',
  card: 'Карта',
  other: 'Другое',
};

export const SOURCE_TYPE_LABELS = {
  payment: 'Платежи по документам',
  employee_salary: 'Зарплаты',
  sale_expense: 'Расходы по продажам',
  expense: 'Прочие расходы',
};

export const DEFAULT_CURRENCY = 'KGS';

// ─── Числа и деньги ─────────────────────────────────────────────────────────

export const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

// Деньги считаются в копейках: сложение float-ов накапливает погрешность
// (0.1 + 0.2 = 0.30000000000000004), и она уезжает вдоль всего графика.
export const roundMoney = (value) => Math.round(toNumber(value) * 100) / 100;

export const formatAmount = (value, currency = DEFAULT_CURRENCY) =>
  `${toNumber(value).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ${currencyLabel(currency)}`;

export const formatSignedAmount = (value, currency = DEFAULT_CURRENCY) => {
  const amount = toNumber(value);
  const sign = amount > 0 ? '+' : '';
  return `${sign}${formatAmount(amount, currency)}`;
};

export const formatPercent = (part, whole) => {
  const total = toNumber(whole);
  if (!total) return '—';
  return `${((toNumber(part) / total) * 100).toFixed(1)} %`;
};

export const formatDate = (value) => (value ? new Date(value).toLocaleDateString('ru-RU') : '—');

// ─── Даты и периоды ─────────────────────────────────────────────────────────

const pad = (value) => String(value).padStart(2, '0');

export const toIsoDate = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const today = () => toIsoDate(new Date());

const parseIsoDate = (iso) => new Date(`${iso}T00:00:00`);

export const shiftDate = (iso, days) => {
  const date = parseIsoDate(iso);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
};

export const diffInDays = (from, to) => {
  const start = parseIsoDate(from).getTime();
  const end = parseIsoDate(to).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.round((end - start) / 86400000);
};

export const PERIOD_PRESETS = [
  {
    value: 'today',
    label: 'Сегодня',
    getRange: () => ({ dateFrom: today(), dateTo: today() }),
  },
  {
    value: 'week',
    label: '7 дней',
    getRange: () => ({ dateFrom: shiftDate(today(), -6), dateTo: today() }),
  },
  {
    value: 'month',
    label: 'Текущий месяц',
    getRange: () => {
      const now = new Date();
      return { dateFrom: toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1)), dateTo: today() };
    },
  },
  {
    value: 'quarter',
    label: 'Квартал',
    getRange: () => {
      const now = new Date();
      const quarterMonth = Math.floor(now.getMonth() / 3) * 3;
      return {
        dateFrom: toIsoDate(new Date(now.getFullYear(), quarterMonth, 1)),
        dateTo: today(),
      };
    },
  },
  {
    value: 'year',
    label: 'Год',
    getRange: () => {
      const now = new Date();
      return { dateFrom: toIsoDate(new Date(now.getFullYear(), 0, 1)), dateTo: today() };
    },
  },
];

export const cleanParams = (params) =>
  Object.fromEntries(
    Object.entries(params || {}).filter(
      ([, value]) => value !== undefined && value !== null && value !== ''
    )
  );

// ─── Разбор строк движений ──────────────────────────────────────────────────

export const getCashboxId = (row) => {
  const raw = row?.cashbox?.id ?? row?.cashbox ?? row?.cashbox_id;
  return raw === undefined || raw === null || raw === '' ? null : String(raw);
};

// Приход/расход одной строки: у платежей и транзакций это direction,
// у прочих расходов направление всегда расходное.
export const splitAmount = (row, forcedDirection) => {
  const amount = Math.abs(toNumber(row?.amount));
  const direction = forcedDirection || row?.direction || 'out';
  return direction === 'in' ? { income: amount, expense: 0 } : { income: 0, expense: amount };
};

const emptyTotals = () => ({ opening: 0, income: 0, expense: 0, closing: 0, operations: 0 });

const sumTotals = (rows) =>
  rows.reduce((acc, row) => {
    acc.opening += row.opening;
    acc.income += row.income;
    acc.expense += row.expense;
    acc.closing += row.closing;
    acc.operations += row.operations;
    return acc;
  }, emptyTotals());

// ─── Остатки по кассам ──────────────────────────────────────────────────────

// Остаток на конец периода = текущий баланс кассы минус движения после периода.
// Остаток на начало = остаток на конец минус оборот внутри периода.
export const buildCashboxRows = ({ cashboxes = [], transactions = [], laterTransactions = [] }) => {
  const rows = new Map();

  const ensureRow = (id, fallbackName) => {
    const key = id ?? 'unassigned';
    if (!rows.has(key)) {
      rows.set(key, {
        key,
        id,
        name: fallbackName || 'Без кассы',
        type: 'other',
        currency: DEFAULT_CURRENCY,
        isActive: true,
        isKnown: false,
        balance: 0,
        income: 0,
        expense: 0,
        laterNet: 0,
        operations: 0,
      });
    }
    return rows.get(key);
  };

  cashboxes.forEach((cashbox) => {
    const row = ensureRow(String(cashbox.id), cashbox.name);
    row.name = cashbox.name || row.name;
    row.type = cashbox.type || 'other';
    row.currency = cashbox.currency || DEFAULT_CURRENCY;
    row.isActive = cashbox.is_active !== false;
    row.isKnown = true;
    row.balance = toNumber(cashbox.balance);
  });

  transactions.forEach((transaction) => {
    const row = ensureRow(getCashboxId(transaction), transaction.cashbox_name);
    const { income, expense } = splitAmount(transaction);
    row.income += income;
    row.expense += expense;
    row.operations += 1;
  });

  laterTransactions.forEach((transaction) => {
    const row = ensureRow(getCashboxId(transaction), transaction.cashbox_name);
    const { income, expense } = splitAmount(transaction);
    row.laterNet += income - expense;
  });

  return [...rows.values()]
    .map((row) => {
      const closing = row.balance - row.laterNet;
      const turnover = row.income - row.expense;
      return { ...row, closing, opening: closing - turnover, turnover };
    })
    .sort((left, right) => right.closing - left.closing);
};

// Группировка остатков: наличные, безналичные и всё остальное.
export const buildBalanceGroups = (cashboxRows) => {
  const groups = [
    { key: 'cash', label: CASHBOX_TYPE_LABELS.cash, rows: [] },
    { key: 'bank', label: CASHBOX_TYPE_LABELS.bank, rows: [] },
    { key: 'other', label: 'Прочие счета', rows: [] },
  ];

  cashboxRows.forEach((row) => {
    const group = groups.find((item) => item.key === row.type) || groups[2];
    group.rows.push(row);
  });

  return groups
    .filter((group) => group.rows.length > 0)
    .map((group) => ({ ...group, totals: sumTotals(group.rows) }));
};

export const getGroupTotals = (groups, key) =>
  groups.find((group) => group.key === key)?.totals || emptyTotals();

export const sumGroupTotals = (groups) => sumTotals(groups.map((group) => group.totals));

export const getCurrencies = (cashboxRows) => [
  ...new Set(cashboxRows.filter((row) => row.isKnown).map((row) => row.currency)),
];

// ─── Обороты по способам оплаты (нал / безнал / карта) ──────────────────────

export const buildMethodRows = (payments = []) => {
  const rows = new Map();

  const ensureRow = (method) => {
    const key = method || 'other';
    if (!rows.has(key)) {
      rows.set(key, {
        key,
        label: PAYMENT_METHOD_LABELS[key] || key,
        income: 0,
        expense: 0,
        operations: 0,
      });
    }
    return rows.get(key);
  };

  payments.forEach((payment) => {
    const row = ensureRow(payment.method);
    const { income, expense } = splitAmount(payment);
    row.income += income;
    row.expense += expense;
    row.operations += 1;
  });

  return [...rows.values()]
    .map((row) => ({ ...row, turnover: row.income + row.expense, net: row.income - row.expense }))
    .sort((left, right) => right.turnover - left.turnover);
};

// ─── Структура движений по источникам ───────────────────────────────────────

export const buildSourceRows = (transactions = []) => {
  const rows = new Map();

  transactions.forEach((transaction) => {
    const key = transaction.source_type || 'other';
    if (!rows.has(key)) {
      rows.set(key, {
        key,
        label: SOURCE_TYPE_LABELS[key] || 'Прочее',
        income: 0,
        expense: 0,
        operations: 0,
      });
    }
    const row = rows.get(key);
    const { income, expense } = splitAmount(transaction);
    row.income += income;
    row.expense += expense;
    row.operations += 1;
  });

  return [...rows.values()]
    .map((row) => ({ ...row, net: row.income - row.expense }))
    .sort((left, right) => right.expense - left.expense);
};

// ─── Динамика движения денег ────────────────────────────────────────────────

const bucketLabel = (key, granularity) => {
  if (granularity === 'month') {
    const [year, month] = key.split('-');
    return `${month}.${year}`;
  }
  const [, month, day] = key.split('-');
  return `${day}.${month}`;
};

const MAX_BUCKETS = 400;

// Дни при коротком периоде, месяцы при длинном — иначе график нечитаем.
export const buildFlowSeries = (transactions = [], { dateFrom, dateTo, openingBalance = 0 }) => {
  const spanDays = diffInDays(dateFrom, dateTo);
  const granularity = spanDays > 62 ? 'month' : 'day';
  const keyOf = (value) => {
    const iso = String(value || '').slice(0, 10);
    return granularity === 'month' ? iso.slice(0, 7) : iso;
  };

  const buckets = new Map();
  let cursor = dateFrom;
  for (let index = 0; index <= MAX_BUCKETS && diffInDays(cursor, dateTo) >= 0; index += 1) {
    buckets.set(keyOf(cursor), { key: keyOf(cursor), income: 0, expense: 0 });
    cursor = granularity === 'month' ? shiftDate(cursor, 28) : shiftDate(cursor, 1);
  }

  transactions.forEach((transaction) => {
    const key = keyOf(transaction.date);
    if (!key) return;
    if (!buckets.has(key)) {
      buckets.set(key, { key, income: 0, expense: 0 });
    }
    const bucket = buckets.get(key);
    const { income, expense } = splitAmount(transaction);
    bucket.income += income;
    bucket.expense += expense;
  });

  let balance = toNumber(openingBalance);
  const points = [...buckets.values()]
    .sort((left, right) => left.key.localeCompare(right.key))
    .map((bucket) => {
      // Накопление float-ов уводило баланс в 0.30000000000000004 — округляем
      // до копеек на каждом шаге, иначе ошибка растёт вдоль всего графика.
      balance = roundMoney(balance + bucket.income - bucket.expense);
      return {
        ...bucket,
        income: roundMoney(bucket.income),
        expense: roundMoney(bucket.expense),
        label: bucketLabel(bucket.key, granularity),
        balance,
      };
    });

  return { points, granularity };
};

// ─── Экспорт остатков в CSV ─────────────────────────────────────────────────

const escapeCsvValue = (value) => {
  const text = value === undefined || value === null ? '' : String(value);
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const csvNumber = (value) => toNumber(value).toFixed(2).replace('.', ',');

export const buildBalanceCsv = ({ groups, totals, dateFrom, dateTo }) => {
  const lines = [
    [`Отчёт об остатках за период ${formatDate(dateFrom)} — ${formatDate(dateTo)}`],
    [],
    [
      'Касса',
      'Тип',
      'Валюта',
      'Остаток на начало',
      'Приход',
      'Расход',
      'Оборот',
      'Остаток на конец',
      'Операций',
    ],
  ];

  groups.forEach((group) => {
    group.rows.forEach((row) => {
      lines.push([
        row.name,
        CASHBOX_TYPE_LABELS[row.type] || 'Прочее',
        currencyLabel(row.currency),
        csvNumber(row.opening),
        csvNumber(row.income),
        csvNumber(row.expense),
        csvNumber(row.turnover),
        csvNumber(row.closing),
        row.operations,
      ]);
    });

    lines.push([
      `Итого · ${group.label}`,
      '',
      '',
      csvNumber(group.totals.opening),
      csvNumber(group.totals.income),
      csvNumber(group.totals.expense),
      csvNumber(group.totals.income - group.totals.expense),
      csvNumber(group.totals.closing),
      group.totals.operations,
    ]);
  });

  lines.push([
    'Всего',
    '',
    '',
    csvNumber(totals.opening),
    csvNumber(totals.income),
    csvNumber(totals.expense),
    csvNumber(totals.income - totals.expense),
    csvNumber(totals.closing),
    totals.operations,
  ]);

  // BOM — иначе Excel открывает кириллицу в CSV кракозябрами.
  const BOM = '﻿';
  return `${BOM}${lines.map((line) => line.map(escapeCsvValue).join(';')).join('\r\n')}`;
};
