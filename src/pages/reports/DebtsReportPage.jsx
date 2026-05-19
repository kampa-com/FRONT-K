import { useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { Button, Card, CardContent } from '@/components/ui';
import { Users, ArrowLeft } from 'lucide-react';
import { Spin, message } from 'antd';
import { useGetDebtsReportQuery } from '@/api/reportApi';
import { formatMoney, getItemValue, getSummaryValue, toNumber } from './reportUtils';
import styles from './StockReportPage.module.scss';

const DebtsReportPage = () => {
  const navigate = useNavigate();
  const { data, isLoading, error } = useGetDebtsReportQuery();
  const receivables = data?.receivables || [];
  const payables = data?.payables || [];
  const rows = [
    ...receivables.map((item) => ({ ...item, debtType: 'receivable' })),
    ...payables.map((item) => ({ ...item, debtType: 'payable' })),
  ];
  const receivable = getSummaryValue(
    data,
    ['receivables_total'],
    receivables.reduce((sum, item) => sum + toNumber(getItemValue(item, ['balance'], 0)), 0)
  );
  const payable = getSummaryValue(
    data,
    ['payables_total'],
    payables.reduce((sum, item) => sum + toNumber(getItemValue(item, ['balance'], 0)), 0)
  );

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке взаиморасчетов');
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
        <Users className={styles.icon} />
        <h1 className={styles.title}>Взаиморасчеты</h1>
      </div>

      <Card>
        <CardContent>
          <div className={styles.summary}>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Нам должны</span>
              <span className={styles.summaryValue}>{formatMoney(receivable)}</span>
            </div>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Мы должны</span>
              <span className={styles.summaryValue}>{formatMoney(payable)}</span>
            </div>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Баланс</span>
              <span className={styles.summaryValue}>{formatMoney(getSummaryValue(data, ['net_position'], toNumber(receivable) - toNumber(payable)))}</span>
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
                    <th>Контрагент</th>
                    <th>Тип</th>
                    <th>Документ</th>
                    <th>Сумма</th>
                    <th>Просрочка</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => (
                    <tr key={getItemValue(item, ['id', 'document_number', 'name'])}>
                      <td>{getItemValue(item, ['customer_name', 'supplier_name'])}</td>
                      <td>{item.debtType === 'payable' ? 'Кредиторская' : 'Дебиторская'}</td>
                      <td>{getItemValue(item, ['number'])}</td>
                      <td className={styles.totalValue}>{formatMoney(getItemValue(item, ['balance'], 0))}</td>
                      <td>
                        <span className={toNumber(getItemValue(item, ['days_overdue', 'daysOverdue'], 0)) > 0 ? `${styles.quantity} ${styles.lowStock}` : ''}>
                          {getItemValue(item, ['days_overdue', 'daysOverdue'], '—')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default DebtsReportPage;
