import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Input } from '@/components/ui';
import { TrendingUp, ArrowLeft } from 'lucide-react';
import { Spin, message } from 'antd';
import { useGetProfitReportQuery } from '@/api/reportApi';
import {
  formatMoney,
  getItemValue,
  getPeriodParams,
  getSummaryValue,
  monthStart,
  toList,
  toNumber,
  today,
} from './reportUtils';
import styles from './StockReportPage.module.scss';

const ProfitReportPage = () => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ start_date: monthStart(), end_date: today() });
  const [draftFilters, setDraftFilters] = useState(filters);
  const { data, isLoading, error } = useGetProfitReportQuery(getPeriodParams(filters));
  const rows = data?.items || toList(data);
  const revenue = getSummaryValue(data, ['revenue', 'total_sales'], 0);
  const cost = getSummaryValue(data, ['cost'], 0);
  const profit = getSummaryValue(data, ['profit'], toNumber(revenue) - toNumber(cost));

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке отчета о прибыли');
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
        <TrendingUp className={styles.icon} />
        <h1 className={styles.title}>Отчет о прибыли</h1>
      </div>

      <Card>
        <div className={styles.filters}>
          <div className={styles.filterGroup}>
            <Input type="date" value={draftFilters.start_date} onChange={(event) => setDraftFilters((prev) => ({ ...prev, start_date: event.target.value }))} />
            <Input type="date" value={draftFilters.end_date} onChange={(event) => setDraftFilters((prev) => ({ ...prev, end_date: event.target.value }))} />
            <Button variant="outline" onClick={() => setFilters(draftFilters)}>Применить</Button>
          </div>
        </div>

        <div className={styles.summary}>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Доход</span>
            <span className={styles.summaryValue}>{formatMoney(revenue)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Расход</span>
            <span className={styles.summaryValue}>{formatMoney(cost)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Прибыль</span>
            <span className={styles.summaryValue}>{formatMoney(profit)}</span>
          </div>
        </div>

        {isLoading ? (
          <div style={{ textAlign: 'center', padding: '50px' }}>
            <Spin size="large" />
          </div>
        ) : rows.length > 0 && (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Товар</th>
                  <th>Продано</th>
                  <th>Доход</th>
                  <th>Себестоимость</th>
                  <th>Прибыль</th>
                  <th>Рентабельность</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => {
                  const itemRevenue = toNumber(getItemValue(item, ['revenue', 'sales'], 0));
                  const itemProfit = toNumber(getItemValue(item, ['profit'], 0));
                  return (
                    <tr key={getItemValue(item, ['product_id', 'id'])}>
                      <td>{getItemValue(item, ['product_name'])}</td>
                      <td>{getItemValue(item, ['quantity_sold'], 0)}</td>
                      <td className={styles.totalValue}>{formatMoney(itemRevenue)}</td>
                      <td className={styles.totalValue}>{formatMoney(getItemValue(item, ['cost'], 0))}</td>
                      <td className={styles.totalValue}>{formatMoney(itemProfit)}</td>
                      <td>{itemRevenue ? Math.round((itemProfit / itemRevenue) * 100) : 0}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};

export default ProfitReportPage;
