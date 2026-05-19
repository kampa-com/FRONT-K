import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Input } from '@/components/ui';
import { ShoppingBag, ArrowLeft } from 'lucide-react';
import { Spin, message } from 'antd';
import { useGetPurchasesReportQuery } from '@/api/reportApi';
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

const PurchasesReportPage = () => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ start_date: monthStart(), end_date: today() });
  const [draftFilters, setDraftFilters] = useState(filters);
  const { data, isLoading, error } = useGetPurchasesReportQuery(getPeriodParams(filters));
  const rows = data?.documents || toList(data);
  const topProducts = data?.top_products || [];
  const totalPurchases = getSummaryValue(
    data,
    ['total_purchases', 'total_amount'],
    rows.reduce((sum, item) => sum + toNumber(getItemValue(item, ['total_amount', 'total'], 0)), 0)
  );
  const totalPaid = getSummaryValue(
    data,
    ['paid_amount', 'total_paid'],
    rows.reduce((sum, item) => sum + toNumber(getItemValue(item, ['paid_amount'], 0)), 0)
  );

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке отчета по закупкам');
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
        <ShoppingBag className={styles.icon} />
        <h1 className={styles.title}>Отчет по закупкам</h1>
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
            <span className={styles.summaryLabel}>Сумма закупок</span>
            <span className={styles.summaryValue}>{formatMoney(totalPurchases)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Оплачено</span>
            <span className={styles.summaryValue}>{formatMoney(totalPaid)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Количество закупок</span>
            <span className={styles.summaryValue}>{getSummaryValue(data, ['documents_count'], rows.length)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Долг поставщикам</span>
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
                  <th>Поставщик</th>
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
                    <td>{getItemValue(item, ['supplier_name', 'supplier'])}</td>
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
                  <th>Закуплено</th>
                  <th>Сумма</th>
                </tr>
              </thead>
              <tbody>
                {topProducts.map((item) => (
                  <tr key={item.product_id}>
                    <td>{item.product_name}</td>
                    <td>{item.quantity_purchased}</td>
                    <td className={styles.totalValue}>{formatMoney(item.total_cost)}</td>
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

export default PurchasesReportPage;
