import { useNavigate } from 'react-router-dom';
import { Card, Button } from '@/components/ui';
import {
  FileText,
  History,
  Package,
  ShoppingCart,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react';
import styles from './ReportsPage.module.scss';

const ReportsPage = () => {
  const navigate = useNavigate();

  const reports = [
    {
      id: 'stock',
      title: 'Остатки',
      description: 'Текущие остатки товаров и стоимость склада',
      icon: Package,
      path: '/reports/stock',
    },
    {
      id: 'sales',
      title: 'Продажи',
      description: 'Продажи, оплаты и задолженность клиентов',
      icon: ShoppingCart,
      path: '/reports/sales',
    },
    {
      id: 'purchases',
      title: 'Закупки',
      description: 'Закупки, оплаты и задолженность поставщикам',
      icon: ShoppingBag,
      path: '/reports/purchases',
    },
    {
      id: 'profit',
      title: 'Прибыль',
      description: 'Доходы, расходы и итоговая прибыль',
      icon: TrendingUp,
      path: '/reports/profit',
    },
    {
      id: 'debts',
      title: 'Взаиморасчеты',
      description: 'Дебиторская и кредиторская задолженность',
      icon: Users,
      path: '/reports/debts',
    },
    {
      id: 'movements',
      title: 'Движения остатков',
      description: 'Готовая история изменений: было, изменение и стало',
      icon: History,
      path: '/reports/movements',
    },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <FileText className={styles.icon} />
          <h1 className={styles.title}>Отчеты</h1>
        </div>
      </div>

      <div className={styles.reportsGrid}>
        {reports.map((report) => {
          const IconComponent = report.icon;
          return (
            <Card
              key={report.id}
              className={styles.reportCard}
              title={
                <div className={styles.reportIcon}>
                  <IconComponent size={32} />
                </div>
              }
            >
              <h3 className={styles.reportTitle}>{report.title}</h3>
              <p className={styles.reportDescription}>{report.description}</p>
              <Button onClick={() => navigate(report.path)} className={styles.reportButton}>
                Открыть отчет
              </Button>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default ReportsPage;
