import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Empty, Segmented, Spin, message } from 'antd';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CreditCard,
  FileSpreadsheet,
  Landmark,
  RefreshCw,
  Scale,
  Users,
  Wallet,
} from 'lucide-react';
import { Button, Card, CardContent, Input } from '@/components/ui';
import { ROUTES } from '@/constants';
import {
  useGetCashboxesQuery,
  useGetExpensesQuery,
  useGetPaymentsQuery,
  useGetTransactionsQuery,
} from '@/api/financeApi';
import { useGetDebtsReportQuery } from '@/api/reportApi';
import { getRows, getTotal } from '@/utils/apiList';
import { downloadBlob, getSummaryValue } from '@pages/reports/reportUtils';
import FinanceStatCard from './components/FinanceStatCard';
import FinanceTable from './components/FinanceTable';
import CashFlowChart from './components/CashFlowChart';
import {
  CASHBOX_TYPE_LABELS,
  DEFAULT_CURRENCY,
  PERIOD_PRESETS,
  SOURCE_TYPE_LABELS,
  buildBalanceCsv,
  buildBalanceGroups,
  buildCashboxRows,
  buildFlowSeries,
  buildMethodRows,
  buildSourceRows,
  cleanParams,
  formatAmount,
  formatDate,
  formatPercent,
  formatSignedAmount,
  getCurrencies,
  getGroupTotals,
  shiftDate,
  sumGroupTotals,
  toNumber,
  today,
} from './financeUtils';
import styles from './FinanceOverviewPage.module.scss';

// Потолок выборки движений: сводка считается на клиенте, поэтому о превышении
// честно предупреждаем, а не показываем «обрезанные» итоги как полные.
const MOVEMENTS_PAGE_SIZE = 1000;

const DEFAULT_RANGE = PERIOD_PRESETS.find((preset) => preset.value === 'month').getRange();

const FinanceOverviewPage = () => {
  const navigate = useNavigate();
  const [preset, setPreset] = useState('month');
  const [period, setPeriod] = useState(DEFAULT_RANGE);
  const [draftPeriod, setDraftPeriod] = useState(DEFAULT_RANGE);

  const movementParams = useMemo(
    () =>
      cleanParams({
        date_from: period.dateFrom,
        date_to: period.dateTo,
        page_size: MOVEMENTS_PAGE_SIZE,
        ordering: '-date',
      }),
    [period]
  );

  // Движения после периода нужны, чтобы получить остаток на конец периода
  // из текущего баланса кассы. Если период заканчивается сегодня — их нет.
  const isCurrentPeriod = period.dateTo >= today();
  const laterParams = useMemo(
    () =>
      cleanParams({
        date_from: shiftDate(period.dateTo, 1),
        page_size: MOVEMENTS_PAGE_SIZE,
      }),
    [period.dateTo]
  );

  const cashboxesQuery = useGetCashboxesQuery({ page_size: 200 });
  const transactionsQuery = useGetTransactionsQuery(movementParams);
  const laterTransactionsQuery = useGetTransactionsQuery(laterParams, { skip: isCurrentPeriod });
  const paymentsQuery = useGetPaymentsQuery(movementParams);
  const expensesQuery = useGetExpensesQuery(movementParams);
  const debtsQuery = useGetDebtsReportQuery({ page_size: 1 });

  const cashboxes = getRows(cashboxesQuery.data);
  const transactions = getRows(transactionsQuery.data);
  const laterTransactions = useMemo(
    () => (isCurrentPeriod ? [] : getRows(laterTransactionsQuery.data)),
    [isCurrentPeriod, laterTransactionsQuery.data]
  );
  const payments = getRows(paymentsQuery.data);
  const expenses = getRows(expensesQuery.data);

  const cashboxRows = useMemo(
    () => buildCashboxRows({ cashboxes, transactions, laterTransactions }),
    [cashboxes, transactions, laterTransactions]
  );
  const balanceGroups = useMemo(() => buildBalanceGroups(cashboxRows), [cashboxRows]);
  const totals = useMemo(() => sumGroupTotals(balanceGroups), [balanceGroups]);
  const cashTotals = getGroupTotals(balanceGroups, 'cash');
  const bankTotals = getGroupTotals(balanceGroups, 'bank');
  const currencies = useMemo(() => getCurrencies(cashboxRows), [cashboxRows]);
  const baseCurrency = currencies.length === 1 ? currencies[0] : DEFAULT_CURRENCY;

  const methodRows = useMemo(() => buildMethodRows(payments), [payments]);
  const sourceRows = useMemo(() => buildSourceRows(transactions), [transactions]);
  const flow = useMemo(
    () =>
      buildFlowSeries(transactions, {
        dateFrom: period.dateFrom,
        dateTo: period.dateTo,
        openingBalance: totals.opening,
      }),
    [transactions, period, totals.opening]
  );

  const expensesTotal = useMemo(
    () => expenses.reduce((sum, expense) => sum + Math.abs(toNumber(expense.amount)), 0),
    [expenses]
  );
  const methodTurnover = methodRows.reduce((sum, row) => sum + row.turnover, 0);

  const receivables = getSummaryValue(debtsQuery.data, ['receivables_total'], 0);
  const payables = getSummaryValue(debtsQuery.data, ['payables_total'], 0);

  const isLoading = cashboxesQuery.isLoading || transactionsQuery.isLoading;
  const isFetching =
    cashboxesQuery.isFetching ||
    transactionsQuery.isFetching ||
    laterTransactionsQuery.isFetching ||
    paymentsQuery.isFetching ||
    expensesQuery.isFetching;
  const hasError = Boolean(cashboxesQuery.error || transactionsQuery.error);

  // Итоги считаются по выгруженным строкам — если бэкенд отдал не всё, говорим об этом.
  const truncatedMovements = getTotal(transactionsQuery.data) > transactions.length;
  const truncatedLater = !isCurrentPeriod && getTotal(laterTransactionsQuery.data) > laterTransactions.length;
  const truncatedPayments = getTotal(paymentsQuery.data) > payments.length;

  useEffect(() => {
    if (cashboxesQuery.error) {
      message.error('Ошибка при загрузке касс');
    }
  }, [cashboxesQuery.error]);

  useEffect(() => {
    if (transactionsQuery.error) {
      message.error('Ошибка при загрузке движений денег');
    }
  }, [transactionsQuery.error]);

  // «Свой период» появляется в переключателе только после ручного выбора дат.
  const presetOptions = useMemo(() => {
    const options = PERIOD_PRESETS.map((item) => ({ value: item.value, label: item.label }));
    return preset === 'custom' ? [...options, { value: 'custom', label: 'Свой период' }] : options;
  }, [preset]);

  const applyPreset = (value) => {
    if (value === 'custom') return;
    setPreset(value);
    const range = PERIOD_PRESETS.find((item) => item.value === value)?.getRange();
    if (range) {
      setPeriod(range);
      setDraftPeriod(range);
    }
  };

  const applyDraft = () => {
    if (draftPeriod.dateFrom > draftPeriod.dateTo) {
      message.warning('Дата начала не может быть позже даты окончания');
      return;
    }
    setPreset('custom');
    setPeriod(draftPeriod);
  };

  const handleRefresh = () => {
    cashboxesQuery.refetch();
    transactionsQuery.refetch();
    paymentsQuery.refetch();
    expensesQuery.refetch();
    debtsQuery.refetch();
    if (!isCurrentPeriod) {
      laterTransactionsQuery.refetch();
    }
  };

  const handleExport = () => {
    if (cashboxRows.length === 0) {
      message.warning('Нечего выгружать: нет данных по кассам');
      return;
    }

    const csv = buildBalanceCsv({
      groups: balanceGroups,
      totals,
      dateFrom: period.dateFrom,
      dateTo: period.dateTo,
    });
    downloadBlob(
      new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
      `ostatki-${period.dateFrom}-${period.dateTo}.csv`
    );
  };

  // ─── Строки таблицы остатков: касса + подытог по группе + общий итог ───────
  const balanceTableRows = useMemo(() => {
    const rows = [];

    balanceGroups.forEach((group) => {
      const groupCurrencies = [...new Set(group.rows.map((row) => row.currency))];
      const groupCurrency = groupCurrencies.length === 1 ? groupCurrencies[0] : baseCurrency;

      group.rows.forEach((row) => rows.push(row));
      rows.push({
        ...group.totals,
        key: `subtotal-${group.key}`,
        name: `Итого · ${group.label}`,
        currency: groupCurrency,
        variant: 'subtotal',
        isSummary: true,
      });
    });

    if (balanceGroups.length > 0) {
      rows.push({
        ...totals,
        key: 'grand-total',
        name: 'Всего по кассам',
        currency: baseCurrency,
        variant: 'total',
        isSummary: true,
      });
    }

    return rows;
  }, [balanceGroups, totals, baseCurrency]);

  const balanceColumns = [
    {
      key: 'name',
      title: 'Касса',
      render: (row) => (
        <span className={styles.cellName}>
          {row.name}
          {!row.isSummary && !row.isKnown && <span className={styles.tag}>вне справочника</span>}
          {!row.isSummary && row.isKnown && !row.isActive && (
            <span className={styles.tagMuted}>неактивна</span>
          )}
        </span>
      ),
    },
    {
      key: 'type',
      title: 'Тип',
      render: (row) => (row.isSummary ? '' : CASHBOX_TYPE_LABELS[row.type] || 'Прочее'),
    },
    {
      key: 'currency',
      title: 'Валюта',
      render: (row) => (row.isSummary ? '' : row.currency),
    },
    {
      key: 'opening',
      title: 'Остаток на начало',
      align: 'right',
      render: (row) => formatAmount(row.opening, row.currency),
    },
    {
      key: 'income',
      title: 'Приход',
      align: 'right',
      render: (row) => (
        <span className={styles.income}>{formatAmount(row.income, row.currency)}</span>
      ),
    },
    {
      key: 'expense',
      title: 'Расход',
      align: 'right',
      render: (row) => (
        <span className={styles.expense}>{formatAmount(row.expense, row.currency)}</span>
      ),
    },
    {
      key: 'turnover',
      title: 'Изменение',
      align: 'right',
      render: (row) => (
        <span className={row.income - row.expense >= 0 ? styles.income : styles.expense}>
          {formatSignedAmount(row.income - row.expense, row.currency)}
        </span>
      ),
    },
    {
      key: 'closing',
      title: 'Остаток на конец',
      align: 'right',
      render: (row) => <strong>{formatAmount(row.closing, row.currency)}</strong>,
    },
    {
      key: 'operations',
      title: 'Операций',
      align: 'right',
      render: (row) => row.operations,
    },
  ];

  const methodColumns = [
    { key: 'label', title: 'Способ оплаты' },
    {
      key: 'income',
      title: 'Приход',
      align: 'right',
      render: (row) => <span className={styles.income}>{formatAmount(row.income, baseCurrency)}</span>,
    },
    {
      key: 'expense',
      title: 'Расход',
      align: 'right',
      render: (row) => (
        <span className={styles.expense}>{formatAmount(row.expense, baseCurrency)}</span>
      ),
    },
    {
      key: 'net',
      title: 'Итого',
      align: 'right',
      render: (row) => formatSignedAmount(row.net, baseCurrency),
    },
    {
      key: 'share',
      title: 'Доля оборота',
      align: 'right',
      render: (row) => formatPercent(row.turnover, methodTurnover),
    },
    { key: 'operations', title: 'Операций', align: 'right' },
  ];

  const sourceColumns = [
    { key: 'label', title: 'Источник' },
    {
      key: 'income',
      title: 'Приход',
      align: 'right',
      render: (row) => <span className={styles.income}>{formatAmount(row.income, baseCurrency)}</span>,
    },
    {
      key: 'expense',
      title: 'Расход',
      align: 'right',
      render: (row) => (
        <span className={styles.expense}>{formatAmount(row.expense, baseCurrency)}</span>
      ),
    },
    {
      key: 'net',
      title: 'Итого',
      align: 'right',
      render: (row) => formatSignedAmount(row.net, baseCurrency),
    },
    { key: 'operations', title: 'Операций', align: 'right' },
  ];

  const recentColumns = [
    { key: 'date', title: 'Дата', render: (row) => formatDate(row.date) },
    { key: 'cashbox_name', title: 'Касса', render: (row) => row.cashbox_name || '—' },
    {
      key: 'source',
      title: 'Источник',
      render: (row) => SOURCE_TYPE_LABELS[row.source_type] || row.source_type || '—',
    },
    {
      key: 'amount',
      title: 'Сумма',
      align: 'right',
      render: (row) => (
        <span className={row.direction === 'in' ? styles.income : styles.expense}>
          {row.direction === 'in' ? '+' : '−'}
          {formatAmount(Math.abs(toNumber(row.amount)), baseCurrency)}
        </span>
      ),
    },
    { key: 'note', title: 'Примечание', render: (row) => row.note || '—' },
  ];

  const recentTransactions = transactions.slice(0, 10);

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.titleSection}>
          <Wallet className={styles.icon} aria-hidden="true" />
          <div>
            <h1 className={styles.title}>Финансы</h1>
            <p className={styles.subtitle}>
              Отчёт об остатках, наличных и безналичных средствах за{' '}
              {formatDate(period.dateFrom)} — {formatDate(period.dateTo)}
            </p>
            {isFetching && <Spin size="small" className={styles.inlineSpin} />}
          </div>
        </div>
        <div className={styles.headerActions}>
          <Button variant="outline" onClick={handleRefresh} loading={isFetching}>
            <RefreshCw size={16} />
            Обновить
          </Button>
          <Button variant="outline" onClick={handleExport}>
            <FileSpreadsheet size={16} />
            Выгрузить CSV
          </Button>
        </div>
      </header>

      <nav className={styles.quickLinks} aria-label="Разделы финансов">
        <Button variant="ghost" onClick={() => navigate(ROUTES.PAYMENTS)}>
          Платежи
        </Button>
        <Button variant="ghost" onClick={() => navigate(ROUTES.CASHBOXES)}>
          Кассы и счета
        </Button>
        <Button variant="ghost" onClick={() => navigate(ROUTES.SALARIES)}>
          Зарплаты
        </Button>
        <Button variant="ghost" onClick={() => navigate(ROUTES.REPORT_DEBTS)}>
          Взаиморасчёты
        </Button>
      </nav>

      <Card>
        <CardContent>
          <div className={styles.filters}>
            <Segmented value={preset} onChange={applyPreset} options={presetOptions} />
            <div className={styles.dateRange}>
              <Input
                type="date"
                label="С"
                value={draftPeriod.dateFrom}
                onChange={(event) =>
                  setDraftPeriod((prev) => ({ ...prev, dateFrom: event.target.value }))
                }
              />
              <Input
                type="date"
                label="По"
                value={draftPeriod.dateTo}
                onChange={(event) =>
                  setDraftPeriod((prev) => ({ ...prev, dateTo: event.target.value }))
                }
              />
              <Button variant="outline" onClick={applyDraft}>
                Применить
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {hasError && (
        <Alert
          type="error"
          showIcon
          message="Не удалось загрузить финансовые данные"
          description="Проверьте соединение и обновите страницу — часть показателей может быть неполной."
        />
      )}

      {(truncatedMovements || truncatedLater || truncatedPayments) && (
        <Alert
          type="warning"
          showIcon
          message="Показана часть движений"
          description={`Сервер вернул больше ${MOVEMENTS_PAGE_SIZE} операций, поэтому обороты и остатки за период рассчитаны не полностью. Выберите более короткий период.`}
        />
      )}

      {currencies.length > 1 && (
        <Alert
          type="info"
          showIcon
          message="В кассах используется несколько валют"
          description={`Валюты: ${currencies.join(', ')}. Итоговые суммы складываются без конвертации.`}
        />
      )}

      {isLoading ? (
        <div className={styles.loader}>
          <Spin size="large" />
        </div>
      ) : (
        <>
          <section className={styles.statsGrid} aria-label="Ключевые показатели">
            <FinanceStatCard
              label="Остаток на конец периода"
              value={formatAmount(totals.closing, baseCurrency)}
              icon={Wallet}
              tone="accent"
              rows={[
                { label: 'На начало периода', value: formatAmount(totals.opening, baseCurrency) },
                {
                  label: 'Изменение',
                  value: formatSignedAmount(totals.income - totals.expense, baseCurrency),
                  tone: totals.income - totals.expense >= 0 ? 'income' : 'expense',
                },
              ]}
            />
            <FinanceStatCard
              label="Наличные"
              value={formatAmount(cashTotals.closing, baseCurrency)}
              hint={`${balanceGroups.find((group) => group.key === 'cash')?.rows.length || 0} касс · ${formatPercent(cashTotals.closing, totals.closing)} остатков`}
              icon={Banknote}
              rows={[
                {
                  label: 'Приход',
                  value: formatAmount(cashTotals.income, baseCurrency),
                  tone: 'income',
                },
                {
                  label: 'Расход',
                  value: formatAmount(cashTotals.expense, baseCurrency),
                  tone: 'expense',
                },
              ]}
            />
            <FinanceStatCard
              label="Безналичные"
              value={formatAmount(bankTotals.closing, baseCurrency)}
              hint={`${balanceGroups.find((group) => group.key === 'bank')?.rows.length || 0} счетов · ${formatPercent(bankTotals.closing, totals.closing)} остатков`}
              icon={Landmark}
              rows={[
                {
                  label: 'Приход',
                  value: formatAmount(bankTotals.income, baseCurrency),
                  tone: 'income',
                },
                {
                  label: 'Расход',
                  value: formatAmount(bankTotals.expense, baseCurrency),
                  tone: 'expense',
                },
              ]}
            />
            <FinanceStatCard
              label="Приход за период"
              value={formatAmount(totals.income, baseCurrency)}
              hint={`${totals.operations} операций всего`}
              icon={ArrowDownLeft}
              tone="positive"
            />
            <FinanceStatCard
              label="Расход за период"
              value={formatAmount(totals.expense, baseCurrency)}
              hint={`Прочие расходы: ${formatAmount(expensesTotal, baseCurrency)}`}
              icon={ArrowUpRight}
              tone="negative"
            />
            <FinanceStatCard
              label="Чистый денежный поток"
              value={formatSignedAmount(totals.income - totals.expense, baseCurrency)}
              hint="Приход минус расход за период"
              icon={Scale}
              tone={totals.income - totals.expense >= 0 ? 'positive' : 'negative'}
            />
            <FinanceStatCard
              label="Нам должны"
              value={formatAmount(receivables, baseCurrency)}
              hint="Дебиторская задолженность"
              icon={Users}
              tone="warning"
            />
            <FinanceStatCard
              label="Мы должны"
              value={formatAmount(payables, baseCurrency)}
              hint={`Баланс расчётов: ${formatSignedAmount(toNumber(receivables) - toNumber(payables), baseCurrency)}`}
              icon={CreditCard}
              tone="warning"
            />
          </section>

          <Card title="Динамика движения денег">
            <CardContent>
              {/* Без движений график был бы «пилой из нулей» — показываем пустое состояние */}
              <CashFlowChart
                points={transactions.length > 0 ? flow.points : []}
                currency={baseCurrency}
                emptyText="За выбранный период движений по кассам не было"
              />
              <p className={styles.note}>
                {flow.granularity === 'month' ? 'Группировка по месяцам' : 'Группировка по дням'}.
                Линия «Остаток» — накопленный остаток по всем кассам.
              </p>
            </CardContent>
          </Card>

          <Card title="Отчёт об остатках по кассам">
            <CardContent>
              {cashboxRows.length === 0 ? (
                <Empty description="Кассы ещё не заведены">
                  <Button onClick={() => navigate(ROUTES.CASHBOXES)}>Добавить кассу</Button>
                </Empty>
              ) : (
                <>
                  <FinanceTable
                    columns={balanceColumns}
                    rows={balanceTableRows}
                    rowKey={(row) => row.key}
                  />
                  <p className={styles.note}>
                    Остаток на конец рассчитан от текущего баланса кассы с учётом движений после{' '}
                    {formatDate(period.dateTo)}. Остаток на начало = остаток на конец минус оборот за
                    период.
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          <div className={styles.columns}>
            <Card title="Обороты по способам оплаты">
              <CardContent>
                <FinanceTable
                  columns={methodColumns}
                  rows={methodRows}
                  rowKey={(row) => row.key}
                  emptyText="Платежей за период не было"
                />
                <p className={styles.note}>
                  Разрез нал / безнал по платежам за период. Зарплаты и внутренние движения сюда не
                  входят — они показаны в структуре ниже.
                </p>
              </CardContent>
            </Card>

            <Card title="Структура движений по источникам">
              <CardContent>
                <FinanceTable
                  columns={sourceColumns}
                  rows={sourceRows}
                  rowKey={(row) => row.key}
                  emptyText="Движений за период не было"
                />
                <p className={styles.note}>
                  Все движения по кассам за период, сгруппированные по типу документа.
                </p>
              </CardContent>
            </Card>
          </div>

          <Card
            title="Последние операции"
            extra={
              <Button variant="link" onClick={() => navigate(ROUTES.PAYMENTS)}>
                Все платежи
              </Button>
            }
          >
            <CardContent>
              <FinanceTable
                columns={recentColumns}
                rows={recentTransactions}
                rowKey={(row, index) => row.id ?? `transaction-${index}`}
                emptyText="Операций за период не было"
              />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};

export default FinanceOverviewPage;
