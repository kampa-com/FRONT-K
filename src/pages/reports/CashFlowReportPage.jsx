import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Input } from '@/components/ui';
import { ArrowLeft, Wallet } from 'lucide-react';
import { Spin, message } from 'antd';
import { useGetCashFlowReportQuery } from '@/api/reportApi';
import {
  formatMoney,
  getItemValue,
  getSummaryValue,
  monthStart,
  toList,
  toNumber,
  today,
} from './reportUtils';
import styles from './StockReportPage.module.scss';

const CashFlowReportPage = () => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ date_from: monthStart(), date_to: today() });
  const [draftFilters, setDraftFilters] = useState(filters);
  const { data, isLoading, error } = useGetCashFlowReportQuery(filters);
  const rows = toList(data);
  const income = getSummaryValue(
    data,
    ['income', 'total_income'],
    rows
      .filter((item) => getItemValue(item, ['direction']) === 'in')
      .reduce((sum, item) => sum + toNumber(getItemValue(item, ['amount'], 0)), 0)
  );
  const expense = getSummaryValue(
    data,
    ['expense', 'total_expense'],
    rows
      .filter((item) => getItemValue(item, ['direction']) === 'out')
      .reduce((sum, item) => sum + toNumber(getItemValue(item, ['amount'], 0)), 0)
  );

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке движения денег');
    }
  }, [error]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Button variant="ghost" onClick={() => navigate('/reports')}>
          <ArrowLeft size={20} />
          Назад к отчетам
        </Button>
      </div>

      <div className={styles.titleSection}>
        <Wallet className={styles.icon} />
        <h1 className={styles.title}>Движение денег</h1>
      </div>

      <Card>
        <div className={styles.filters}>
          <div className={styles.filterGroup}>
            <Input type="date" value={draftFilters.date_from} onChange={(event) => setDraftFilters((prev) => ({ ...prev, date_from: event.target.value }))} />
            <Input type="date" value={draftFilters.date_to} onChange={(event) => setDraftFilters((prev) => ({ ...prev, date_to: event.target.value }))} />
            <Button variant="outline" onClick={() => setFilters(draftFilters)}>Применить</Button>
          </div>
        </div>

        <div className={styles.summary}>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Приход</span>
            <span className={styles.summaryValue}>{formatMoney(income)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Расход</span>
            <span className={styles.summaryValue}>{formatMoney(expense)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Итого</span>
            <span className={styles.summaryValue}>{formatMoney(toNumber(income) - toNumber(expense))}</span>
          </div>
        </div>

        {isLoading ? (
          <div style={{ textAlign: 'center', padding: '50px' }}>
            <Spin size="large" />
          </div>
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Дата</th>
                  <th>Касса</th>
                  <th>Тип</th>
                  <th>Платеж</th>
                  <th>Сумма</th>
                  <th>Примечание</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={getItemValue(item, ['id', 'payment_id'])}>
                    <td>{new Date(getItemValue(item, ['date'])).toLocaleDateString('ru-RU')}</td>
                    <td>{getItemValue(item, ['cashbox_name', 'cashbox'])}</td>
                    <td>{getItemValue(item, ['direction']) === 'out' ? 'Расход' : 'Приход'}</td>
                    <td>{getItemValue(item, ['payment_id', 'payment'])}</td>
                    <td className={styles.totalValue}>{formatMoney(getItemValue(item, ['amount'], 0))}</td>
                    <td>{getItemValue(item, ['note'])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};

export default CashFlowReportPage;
