import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Input } from '@/components/ui';
import { ShoppingCart, ArrowLeft } from 'lucide-react';
import { Spin, message } from 'antd';
import { useGetSalesReportQuery } from '@/api/reportApi';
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

const SalesReportPage = () => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ start_date: monthStart(), end_date: today() });
  const [draftFilters, setDraftFilters] = useState(filters);
  const { data, isLoading, error } = useGetSalesReportQuery(getPeriodParams(filters));
  const rows = data?.documents || toList(data);
  const topProducts = data?.top_products || [];
  const totalSales = getSummaryValue(
    data,
    ['total_amount', 'total_sales', 'revenue'],
    rows.reduce((sum, item) => sum + toNumber(getItemValue(item, ['total_amount', 'total'], 0)), 0)
  );
  const totalPaid = getSummaryValue(
    data,
    ['paid_amount', 'total_paid'],
    rows.reduce((sum, item) => sum + toNumber(getItemValue(item, ['paid_amount'], 0)), 0)
  );

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке отчета по продажам');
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
        <ShoppingCart className={styles.icon} />
        <h1 className={styles.title}>Отчет по продажам</h1>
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
            <span className={styles.summaryLabel}>Сумма продаж</span>
            <span className={styles.summaryValue}>{formatMoney(totalSales)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Оплачено</span>
            <span className={styles.summaryValue}>{formatMoney(totalPaid)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Количество продаж</span>
            <span className={styles.summaryValue}>{getSummaryValue(data, ['documents_count'], rows.length)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Долг клиентов</span>
            <span className={styles.summaryValue}>{formatMoney(getSummaryValue(data, ['balance'], 0))}</span>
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
                  <th>Номер</th>
                  <th>Клиент</th>
                  <th>Статус</th>
                  <th>Сумма</th>
                  <th>Оплачено</th>
                  <th>Долг</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={getItemValue(item, ['id', 'number'])}>
                    <td>{new Date(getItemValue(item, ['date'])).toLocaleDateString('ru-RU')}</td>
                    <td className={styles.sku}>{getItemValue(item, ['number'])}</td>
                    <td>{getItemValue(item, ['customer_name', 'customer.name', 'client'])}</td>
                    <td>{getItemValue(item, ['status_display', 'status'])}</td>
                    <td className={styles.totalValue}>{formatMoney(getItemValue(item, ['total_amount', 'total'], 0))}</td>
                    <td className={styles.totalValue}>{formatMoney(getItemValue(item, ['paid_amount'], 0))}</td>
                    <td className={styles.totalValue}>{formatMoney(getItemValue(item, ['balance'], 0))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {topProducts.length > 0 && (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Топ товар</th>
                  <th>Продано</th>
                  <th>Выручка</th>
                </tr>
              </thead>
              <tbody>
                {topProducts.map((item) => (
                  <tr key={item.product_id}>
                    <td>{item.product_name}</td>
                    <td>{item.quantity_sold}</td>
                    <td className={styles.totalValue}>{formatMoney(item.revenue)}</td>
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

export default SalesReportPage;
