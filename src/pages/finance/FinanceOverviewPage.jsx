import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, CardContent, Input } from '@/components/ui';
import { Spin, message } from 'antd';
import {
  Banknote,
  CreditCard,
  Landmark,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  useGetCashboxesQuery,
  useGetExpensesQuery,
  useGetPaymentsQuery,
} from '@/api/financeApi';
import { getRows } from '@/utils/apiList';
import { ROUTES } from '@/constants';
import { formatMoney, monthStart, toNumber, today } from '@/pages/reports/reportUtils';
import styles from './FinanceOverviewPage.module.scss';

// Классификация касс: наличные vs безналичные (всё, что не cash).
const isCashType = (type) => type === 'cash';

// Способы оплаты платежей/расходов -> нал / безнал / прочее.
const METHOD_LABELS = {
  cash: 'Наличные',
  bank_transfer: 'Банковский перевод',
  card: 'Карта',
  other: 'Другое',
};
const METHOD_ORDER = ['cash', 'bank_transfer', 'card', 'other'];
const CASH_METHODS = new Set(['cash']);

const FINANCE_TABS = [
  { label: 'Обзор', to: ROUTES.FINANCE, exact: true },
  { label: 'Платежи', to: ROUTES.PAYMENTS },
  { label: 'Кассы', to: ROUTES.CASHBOXES },
  { label: 'Зарплаты', to: ROUTES.SALARIES },
];

const emptyFlow = () => ({ in: 0, out: 0 });

const FinanceOverviewPage = () => {
  const [filters, setFilters] = useState({ date_from: monthStart(), date_to: today() });
  const [draftFilters, setDraftFilters] = useState(filters);

  const flowParams = useMemo(
    () => ({
      date_from: filters.date_from,
      date_to: filters.date_to,
      page_size: 1000,
      ordering: '-date',
    }),
    [filters]
  );

  const {
    data: cashboxesData,
    isLoading: isLoadingCashboxes,
    error: cashboxesError,
  } = useGetCashboxesQuery({ page_size: 200 });
  const {
    data: paymentsData,
    isLoading: isLoadingPayments,
    error: paymentsError,
  } = useGetPaymentsQuery(flowParams);
  const {
    data: expensesData,
    isLoading: isLoadingExpenses,
    error: expensesError,
  } = useGetExpensesQuery(flowParams);

  const cashboxes = getRows(cashboxesData);
  const payments = getRows(paymentsData);
  const expenses = getRows(expensesData);

  // ── Остатки по кассам: нал / безнал / общий ──
  const balances = useMemo(() => {
    const active = cashboxes.filter((cashbox) => cashbox.is_active !== false);
    const cash = active
      .filter((cashbox) => isCashType(cashbox.type))
      .reduce((sum, cashbox) => sum + toNumber(cashbox.balance), 0);
    const bank = active
      .filter((cashbox) => !isCashType(cashbox.type))
      .reduce((sum, cashbox) => sum + toNumber(cashbox.balance), 0);
    return { cash, bank, total: cash + bank };
  }, [cashboxes]);

  // ── Движение денег за период по способам оплаты ──
  const flow = useMemo(() => {
    const byMethod = METHOD_ORDER.reduce((acc, method) => {
      acc[method] = emptyFlow();
      return acc;
    }, {});

    const add = (method, direction, amount) => {
      const key = byMethod[method] ? method : 'other';
      byMethod[key][direction === 'out' ? 'out' : 'in'] += toNumber(amount);
    };

    payments.forEach((payment) => add(payment.method, payment.direction, payment.amount));
    // Прочие расходы всегда идут в расход.
    expenses.forEach((expense) => add(expense.method, 'out', expense.amount));

    const totals = METHOD_ORDER.reduce(
      (acc, method) => {
        acc.in += byMethod[method].in;
        acc.out += byMethod[method].out;
        return acc;
      },
      emptyFlow()
    );

    const cashFlow = emptyFlow();
    const bankFlow = emptyFlow();
    METHOD_ORDER.forEach((method) => {
      const target = CASH_METHODS.has(method) ? cashFlow : bankFlow;
      target.in += byMethod[method].in;
      target.out += byMethod[method].out;
    });

    return { byMethod, totals, cashFlow, bankFlow };
  }, [payments, expenses]);

  const cashboxRows = useMemo(
    () =>
      [...cashboxes].sort((a, b) => toNumber(b.balance) - toNumber(a.balance)),
    [cashboxes]
  );

  useEffect(() => {
    if (cashboxesError || paymentsError || expensesError) {
      message.error('Не удалось загрузить финансовые данные');
    }
  }, [cashboxesError, paymentsError, expensesError]);

  const isLoading = isLoadingCashboxes || isLoadingPayments || isLoadingExpenses;
  const netFlow = flow.totals.in - flow.totals.out;

  const kpis = [
    {
      key: 'total',
      icon: Wallet,
      label: 'Общий остаток',
      value: balances.total,
      accent: true,
    },
    { key: 'cash', icon: Banknote, label: 'Наличные (нал)', value: balances.cash },
    { key: 'bank', icon: Landmark, label: 'Безналичные (безнал)', value: balances.bank },
    { key: 'in', icon: TrendingUp, label: 'Приход за период', value: flow.totals.in, tone: 'income' },
    { key: 'out', icon: TrendingDown, label: 'Расход за период', value: flow.totals.out, tone: 'expense' },
    {
      key: 'net',
      icon: CreditCard,
      label: 'Чистый поток',
      value: netFlow,
      tone: netFlow >= 0 ? 'income' : 'expense',
    },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <Wallet className={styles.icon} />
          <h1 className={styles.title}>Финансы</h1>
        </div>
        <div className={styles.period}>
          <Input
            type="date"
            value={draftFilters.date_from}
            onChange={(event) =>
              setDraftFilters((prev) => ({ ...prev, date_from: event.target.value }))
            }
          />
          <Input
            type="date"
            value={draftFilters.date_to}
            onChange={(event) =>
              setDraftFilters((prev) => ({ ...prev, date_to: event.target.value }))
            }
          />
          <Button variant="outline" onClick={() => setFilters(draftFilters)}>
            Применить
          </Button>
        </div>
      </div>

      <nav className={styles.tabs}>
        {FINANCE_TABS.map((tab) => (
          <Link
            key={tab.to}
            to={tab.to}
            className={`${styles.tab} ${tab.exact ? styles.tabActive : ''}`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      {isLoading ? (
        <div className={styles.loader}>
          <Spin size="large" />
        </div>
      ) : (
        <>
          <div className={styles.kpiGrid}>
            {kpis.map(({ key, icon: Icon, label, value, accent, tone }) => (
              <Card
                key={key}
                className={`${styles.kpiCard} ${accent ? styles.kpiAccent : ''}`}
              >
                <CardContent>
                  <div className={styles.kpiHead}>
                    <span className={styles.kpiLabel}>{label}</span>
                    <Icon size={18} className={styles.kpiIcon} />
                  </div>
                  <span className={`${styles.kpiValue} ${tone ? styles[tone] : ''}`}>
                    {formatMoney(value)}
                  </span>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardContent>
              <div className={styles.sectionHead}>
                <h2 className={styles.sectionTitle}>Отчёт об остатках по кассам</h2>
                <Link to={ROUTES.CASHBOXES} className={styles.sectionLink}>
                  Все кассы
                </Link>
              </div>

              {cashboxRows.length === 0 ? (
                <p className={styles.empty}>Кассы ещё не заведены</p>
              ) : (
                <div className={styles.tableWrapper}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Касса</th>
                        <th>Тип</th>
                        <th>Валюта</th>
                        <th>Статус</th>
                        <th className={styles.right}>Остаток</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cashboxRows.map((cashbox) => (
                        <tr key={cashbox.id}>
                          <td>{cashbox.name}</td>
                          <td>
                            <span
                              className={`${styles.badge} ${
                                isCashType(cashbox.type) ? styles.badgeCash : styles.badgeBank
                              }`}
                            >
                              {isCashType(cashbox.type) ? 'Наличные' : 'Безналичные'}
                            </span>
                          </td>
                          <td>{cashbox.currency || 'KGS'}</td>
                          <td className={styles.muted}>
                            {cashbox.is_active === false ? 'Неактивна' : 'Активна'}
                          </td>
                          <td className={`${styles.right} ${styles.money}`}>
                            {toNumber(cashbox.balance).toLocaleString('ru-RU')}{' '}
                            {cashbox.currency || 'KGS'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={4}>Итого наличными</td>
                        <td className={`${styles.right} ${styles.money}`}>
                          {formatMoney(balances.cash)}
                        </td>
                      </tr>
                      <tr>
                        <td colSpan={4}>Итого безналичными</td>
                        <td className={`${styles.right} ${styles.money}`}>
                          {formatMoney(balances.bank)}
                        </td>
                      </tr>
                      <tr className={styles.grandTotal}>
                        <td colSpan={4}>Общий остаток</td>
                        <td className={`${styles.right} ${styles.money}`}>
                          {formatMoney(balances.total)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <div className={styles.sectionHead}>
                <h2 className={styles.sectionTitle}>Движение денег за период</h2>
                <Link to={ROUTES.PAYMENTS} className={styles.sectionLink}>
                  Все платежи
                </Link>
              </div>
              <p className={styles.periodNote}>
                {new Date(filters.date_from).toLocaleDateString('ru-RU')} —{' '}
                {new Date(filters.date_to).toLocaleDateString('ru-RU')}
              </p>

              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Способ оплаты</th>
                      <th className={styles.right}>Приход</th>
                      <th className={styles.right}>Расход</th>
                      <th className={styles.right}>Итого</th>
                    </tr>
                  </thead>
                  <tbody>
                    {METHOD_ORDER.map((method) => {
                      const stat = flow.byMethod[method];
                      const net = stat.in - stat.out;
                      return (
                        <tr key={method}>
                          <td>{METHOD_LABELS[method]}</td>
                          <td className={`${styles.right} ${styles.income}`}>
                            +{stat.in.toLocaleString('ru-RU')}
                          </td>
                          <td className={`${styles.right} ${styles.expense}`}>
                            -{stat.out.toLocaleString('ru-RU')}
                          </td>
                          <td className={`${styles.right} ${styles.money}`}>
                            {net.toLocaleString('ru-RU')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>Наличные</td>
                      <td className={`${styles.right} ${styles.income}`}>
                        +{flow.cashFlow.in.toLocaleString('ru-RU')}
                      </td>
                      <td className={`${styles.right} ${styles.expense}`}>
                        -{flow.cashFlow.out.toLocaleString('ru-RU')}
                      </td>
                      <td className={`${styles.right} ${styles.money}`}>
                        {(flow.cashFlow.in - flow.cashFlow.out).toLocaleString('ru-RU')}
                      </td>
                    </tr>
                    <tr>
                      <td>Безналичные</td>
                      <td className={`${styles.right} ${styles.income}`}>
                        +{flow.bankFlow.in.toLocaleString('ru-RU')}
                      </td>
                      <td className={`${styles.right} ${styles.expense}`}>
                        -{flow.bankFlow.out.toLocaleString('ru-RU')}
                      </td>
                      <td className={`${styles.right} ${styles.money}`}>
                        {(flow.bankFlow.in - flow.bankFlow.out).toLocaleString('ru-RU')}
                      </td>
                    </tr>
                    <tr className={styles.grandTotal}>
                      <td>Всего</td>
                      <td className={`${styles.right} ${styles.income}`}>
                        +{flow.totals.in.toLocaleString('ru-RU')}
                      </td>
                      <td className={`${styles.right} ${styles.expense}`}>
                        -{flow.totals.out.toLocaleString('ru-RU')}
                      </td>
                      <td className={`${styles.right} ${styles.money}`}>
                        {netFlow.toLocaleString('ru-RU')}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};

export default FinanceOverviewPage;
