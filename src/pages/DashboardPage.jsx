import { Card } from '@components/ui';
import { useGetDashboardStatsQuery } from '@/api/reportApi';
import { Spin } from 'antd';
import dayjs from 'dayjs';
import styles from './DashboardPage.module.scss';

const DashboardPage = () => {
  // Получаем статистику за последний месяц
  const startDate = dayjs().subtract(1, 'month').format('YYYY-MM-DD');
  const endDate = dayjs().format('YYYY-MM-DD');

  const { data, isLoading } = useGetDashboardStatsQuery({
    start_date: startDate,
    end_date: endDate,
  });

  if (isLoading) {
    return (
      <div className={styles.container}>
        <div style={{ textAlign: 'center', padding: '100px' }}>
          <Spin size="large" />
        </div>
      </div>
    );
  }

  const stats = data?.summary || {};

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Дашборд</h1>
      <div className={styles.grid}>
        <Card
          title="Продажи"
          extra={
            <span className={styles.cardValue}>
              {parseFloat(stats.sales_total || 0).toLocaleString('ru-RU')} KGS
            </span>
          }
        >
          <p className={styles.cardSubtitle}>за последний месяц</p>
        </Card>
        <Card
          title="Закупки"
          extra={
            <span className={styles.cardValue}>
              {parseFloat(stats.purchases_total || 0).toLocaleString('ru-RU')} KGS
            </span>
          }
        >
          <p className={styles.cardSubtitle}>за последний месяц</p>
        </Card>
        <Card
          title="Прибыль"
          extra={
            <span className={styles.cardValue}>
              {parseFloat(stats.gross_profit || 0).toLocaleString('ru-RU')} KGS
            </span>
          }
        >
          <p className={styles.cardSubtitle}>за последний месяц</p>
        </Card>
        <Card title="Низкий остаток" extra={<span className={styles.cardValue}>{stats.low_stock_count || 0}</span>}>
          <p className={styles.cardSubtitle}>товаров ниже минимума</p>
        </Card>
      </div>
    </div>
  );
};

export default DashboardPage;
