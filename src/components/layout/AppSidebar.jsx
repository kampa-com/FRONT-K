import { Link, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Building2,
  ClipboardCheck,
  DollarSign,
  FileText,
  Home,
  Package,
  Receipt,
  RotateCcw,
  ScanLine,
  ShoppingBag,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
  Warehouse,
} from 'lucide-react';
import { ROLES, ROUTES } from '@constants';
import { selectCurrentUser } from '@store/slices/authSlice';
import { setSidebarCollapsed } from '@store/slices/uiSlice';
import styles from './AppSidebar.module.scss';

const menuItems = [
  { icon: Home, label: 'Главная', to: ROUTES.HOME },
  // Компании, которые платят за KAMPA. Отличается от «Клиенты» ниже — там покупатели.
  { icon: Building2, label: 'Клиенты сервиса', to: ROUTES.TENANTS, roles: [ROLES.SUPER_ADMIN] },
  { icon: Receipt, label: 'Касса', to: ROUTES.CASHIER_DESK },
  { type: 'separator', label: 'Справочники' },
  { icon: Users, label: 'Клиенты', to: ROUTES.CUSTOMERS },
  { icon: Users, label: 'Поставщики', to: ROUTES.SUPPLIERS },
  { icon: Package, label: 'Товары', to: ROUTES.PRODUCTS },
  { icon: Warehouse, label: 'Склады', to: ROUTES.WAREHOUSES },
  {
    icon: ScanLine,
    label: 'Сканирование',
    to: ROUTES.WAREHOUSE_SCAN,
    roles: ['super_admin', 'company_admin', 'manager', 'warehouse_worker', 'warehouse_keeper'],
  },
  { icon: Users, label: 'Сотрудники', to: ROUTES.USERS },
  { type: 'separator', label: 'Документы' },
  { icon: ShoppingCart, label: 'Продажи', to: ROUTES.SALES },
  {
    icon: Truck,
    label: 'Доставки продаж',
    to: ROUTES.SALE_DELIVERIES,
    roles: ['super_admin', 'company_admin', 'manager', 'agent'],
  },
  {
    icon: ClipboardCheck,
    label: 'Очередь склада',
    to: ROUTES.SALE_WAREHOUSE_QUEUE,
    roles: ['super_admin', 'company_admin', 'manager', 'warehouse_worker', 'warehouse_keeper'],
  },
  {
    icon: DollarSign,
    label: 'Проверка оплаты',
    to: ROUTES.SALE_PAYMENT_REVIEW,
    roles: ['super_admin', 'company_admin', 'manager'],
  },
  { icon: RotateCcw, label: 'Возвраты клиентов', to: ROUTES.SALE_RETURNS },
  { icon: ShoppingBag, label: 'Закупки', to: ROUTES.PURCHASES },
  {
    icon: RotateCcw,
    label: 'Возвраты поставщику',
    to: ROUTES.SUPPLIER_RETURNS,
    roles: ['super_admin', 'company_admin', 'manager'],
  },
  {
    icon: Truck,
    label: 'Доставки закупок',
    to: ROUTES.PURCHASE_DELIVERIES,
    roles: ['super_admin', 'company_admin', 'manager', 'driver'],
  },
  { icon: ClipboardCheck, label: 'Приемка', to: ROUTES.PURCHASE_RECEIVING },
  {
    icon: FileText,
    label: 'Остатки склада',
    to: ROUTES.REPORT_STOCK,
    roles: ['super_admin', 'company_admin', 'manager', 'accountant'],
  },
  { type: 'separator', label: 'Финансы' },
  { icon: DollarSign, label: 'Финансы', to: ROUTES.FINANCE },
  { icon: Wallet, label: 'Кассы и счета', to: ROUTES.CASHBOXES },
  {
    icon: DollarSign,
    label: 'Зарплаты',
    to: ROUTES.SALARIES,
    roles: ['super_admin', 'company_admin', 'accountant'],
  },
  { type: 'separator', label: 'Отчеты' },
  { icon: FileText, label: 'Отчеты', to: ROUTES.REPORTS },
];

const AppSidebar = ({ collapsed, isMobile = false }) => {
  const dispatch = useDispatch();
  const location = useLocation();
  const currentUser = useSelector(selectCurrentUser);
  const role = currentUser?.role;

  const limitedRoutesByRole = {
    agent: [ROUTES.HOME, ROUTES.CUSTOMERS, ROUTES.PRODUCTS, ROUTES.SALES, ROUTES.SALE_DELIVERIES, ROUTES.SALE_RETURNS],
    warehouse_worker: [ROUTES.HOME, ROUTES.PRODUCTS, ROUTES.WAREHOUSE_SCAN, ROUTES.SALE_WAREHOUSE_QUEUE, ROUTES.PURCHASE_RECEIVING],
    warehouse_keeper: [ROUTES.HOME, ROUTES.PRODUCTS, ROUTES.WAREHOUSE_SCAN, ROUTES.SALE_WAREHOUSE_QUEUE, ROUTES.PURCHASE_RECEIVING],
    driver: [ROUTES.HOME, ROUTES.PURCHASE_DELIVERIES],
    // Кассир работает с продажами и справочниками. Деньги, закупки, склад,
    // отчёты и сотрудники ему закрыты — и в меню, и на бэке.
    // Возвраты сюда не входят: бэкенд отдаёт их только менеджеру и агенту,
    // и пункт меню вёл кассира в 403.
    cashier: [
      ROUTES.HOME,
      ROUTES.CASHIER_DESK,
      ROUTES.CUSTOMERS,
      ROUTES.PRODUCTS,
      ROUTES.SALES,
    ],
  };

  const limitedSeparatorsByRole = {
    agent: ['Документы'],
    warehouse_worker: ['Документы'],
    warehouse_keeper: ['Документы'],
    driver: ['Документы'],
    cashier: ['Справочники', 'Документы'],
  };

  const limitedRoutes = limitedRoutesByRole[role];
  const limitedSeparators = limitedSeparatorsByRole[role];

  const handleNavigate = () => {
    if (isMobile) {
      dispatch(setSidebarCollapsed(true));
    }
  };

  return (
    <aside
      className={[styles.sidebar, collapsed ? styles.collapsed : '']
        .filter(Boolean)
        .join(' ')}
    >
      <div className={styles.logo}>
        <span>{collapsed ? 'КМ' : 'КАМПА'}</span>
      </div>

      <nav className={styles.nav}>
        {menuItems.map((item, index) => {
          if (item.roles && !item.roles.includes(role)) {
            return null;
          }

          if (item.type === 'separator') {
            if (limitedSeparators && !limitedSeparators.includes(item.label)) {
              return null;
            }
            if (collapsed) {
              return null;
            }
            return (
              <div key={index} className={styles.separator}>
                {item.label}
              </div>
            );
          }

          if (limitedRoutes && !limitedRoutes.includes(item.to)) {
            return null;
          }

          const Icon = item.icon;
          const isActive =
            location.pathname === item.to || (item.to !== '/' && location.pathname.startsWith(item.to));

          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={handleNavigate}
              className={`${styles.link} ${isActive ? styles.active : ''}`}
            >
              <Icon />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
};

export default AppSidebar;
