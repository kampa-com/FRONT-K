import { useNavigate } from 'react-router-dom';
import { Tabs } from 'antd';
import { FileText } from 'lucide-react';
import StockReportPage from './StockReportPage';
import SalesReportPage from './SalesReportPage';
import PurchasesReportPage from './PurchasesReportPage';
import ProfitReportPage from './ProfitReportPage';
import DebtsReportPage from './DebtsReportPage';
import MovementsReportPage from './MovementsReportPage';
import styles from './ReportsPage.module.scss';

/**
 * Главная страница отчётов — Tabs вместо карточек.
 * Отчёты рендерятся напрямую без лишнего шага.
 */
const TAB_KEYS = ['stock', 'sales', 'purchases', 'profit', 'debts', 'movements'];

const tabItems = [
  { key: 'stock',     label: 'Остатки',              children: <StockReportPage embedded /> },
  { key: 'sales',     label: 'Продажи',              children: <SalesReportPage embedded /> },
  { key: 'purchases', label: 'Закупки',              children: <PurchasesReportPage embedded /> },
  { key: 'profit',    label: 'Прибыль',              children: <ProfitReportPage embedded /> },
  { key: 'debts',     label: 'Взаиморасчёты',        children: <DebtsReportPage embedded /> },
  { key: 'movements', label: 'Движения остатков',    children: <MovementsReportPage embedded /> },
];

const ReportsPage = () => {
  const navigate = useNavigate();

  const handleTabChange = (key) => {
    navigate(`/reports/${key}`, { replace: true });
  };

  // Определяем активную вкладку из URL
  const pathPart = window.location.pathname.replace('/reports', '').replace('/', '');
  const activeKey = TAB_KEYS.includes(pathPart) ? pathPart : 'stock';

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <FileText className={styles.icon} />
          <h1 className={styles.title}>Отчёты</h1>
        </div>
      </div>

      <Tabs
        activeKey={activeKey}
        onChange={handleTabChange}
        items={tabItems}
        className={styles.tabs}
        destroyInactiveTabPane
      />
    </div>
  );
};

export default ReportsPage;
