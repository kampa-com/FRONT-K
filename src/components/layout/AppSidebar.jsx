import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  AlertTriangle,
  Building2,
  ChevronDown,
  ClipboardCheck,
  DollarSign,
  Download,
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
  Settings,
} from 'lucide-react';
import { ROLES, ROUTES } from '@constants';
import { selectCurrentUser } from '@store/slices/authSlice';
import { setSidebarCollapsed } from '@store/slices/uiSlice';
import { isDesktopApp } from '@/utils/desktopApp';
import styles from './AppSidebar.module.scss';

/**
 * Конфигурация меню.
 * type: 'separator' — заголовок группы
 * type: 'group'     — сворачиваемая группа со вложенными items
 * иначе             — обычная ссылка
 */
const menuItems = [
  { icon: Home, label: 'Главная', to: ROUTES.HOME },
  { icon: Building2, label: 'Клиенты сервиса', to: ROUTES.TENANTS, roles: [ROLES.SUPER_ADMIN] },
  { icon: AlertTriangle, label: 'Ошибки системы', to: ROUTES.SYSTEM_ERRORS, roles: [ROLES.SUPER_ADMIN] },
  { icon: Receipt, label: 'Касса', to: ROUTES.CASHIER_DESK },
  { type: 'separator', label: 'Справочники' },

  // Контакты — группа (Клиенты + Поставщики)
  {
    type: 'group',
    icon: Users,
    label: 'Контакты',
    id: 'contacts',
    hiddenRoles: ['cashier'],
    items: [
      { icon: Users, label: 'Покупатели', to: ROUTES.CUSTOMERS },
      { icon: Users, label: 'Поставщики', to: ROUTES.SUPPLIERS, roles: ['super_admin', 'company_admin', 'manager', 'accountant'] },
    ],
  },

  { icon: Package, label: 'Товары', to: ROUTES.PRODUCTS },
  { icon: Warehouse, label: 'Склады', to: ROUTES.WAREHOUSES, roles: ['super_admin', 'company_admin', 'manager', 'warehouse_worker', 'warehouse_keeper'] },
  {
    icon: ScanLine,
    label: 'Сканирование',
    to: ROUTES.WAREHOUSE_SCAN,
    roles: ['super_admin', 'company_admin', 'manager', 'warehouse_worker', 'warehouse_keeper'],
  },
  { icon: Users, label: 'Сотрудники', to: ROUTES.USERS, roles: ['super_admin', 'company_admin', 'manager'] },

  { type: 'separator', label: 'Документы' },

  // Продажи — группа
  {
    type: 'group',
    icon: ShoppingCart,
    label: 'Продажи',
    id: 'sales',
    roles: ['super_admin', 'company_admin', 'manager', 'agent', 'cashier'],
    items: [
      { icon: ShoppingCart, label: 'Список продаж', to: ROUTES.SALES },
      { icon: RotateCcw, label: 'Возвраты', to: ROUTES.SALE_RETURNS },
    ],
  },

  {
    icon: ClipboardCheck,
    label: 'Очередь склада',
    to: ROUTES.SALE_WAREHOUSE_QUEUE,
    roles: ['warehouse_worker', 'warehouse_keeper'],
  },

  // Закупки — группа
  {
    type: 'group',
    icon: ShoppingBag,
    label: 'Закупки',
    id: 'purchases',
    roles: ['super_admin', 'company_admin', 'manager', 'driver', 'warehouse_worker', 'warehouse_keeper'],
    items: [
      { icon: ShoppingBag, label: 'Список закупок', to: ROUTES.PURCHASES, roles: ['super_admin', 'company_admin', 'manager'] },
      { icon: Truck, label: 'Доставки', to: ROUTES.PURCHASE_DELIVERIES, roles: ['super_admin', 'company_admin', 'manager', 'driver'] },
      { icon: ClipboardCheck, label: 'Приёмка', to: ROUTES.PURCHASE_RECEIVING },
      { icon: RotateCcw, label: 'Возвраты поставщику', to: ROUTES.SUPPLIER_RETURNS, roles: ['super_admin', 'company_admin', 'manager'] },
    ],
  },

  {
    icon: FileText,
    label: 'Остатки склада',
    to: ROUTES.REPORT_STOCK,
    roles: ['super_admin', 'company_admin', 'manager', 'accountant'],
  },

  { type: 'separator', label: 'Финансы' },

  // Финансы — группа
  {
    type: 'group',
    icon: DollarSign,
    label: 'Финансы',
    id: 'finance',
    roles: ['super_admin', 'company_admin', 'manager', 'accountant'],
    items: [
      { icon: Wallet, label: 'Финансы', to: ROUTES.FINANCE },
      { icon: Receipt, label: 'Платежи', to: ROUTES.PAYMENTS },
      { icon: Wallet, label: 'Кассы и счета', to: ROUTES.CASHBOXES, roles: ['super_admin', 'company_admin', 'accountant', 'manager'] },
      { icon: DollarSign, label: 'Зарплаты', to: ROUTES.SALARIES, roles: ['super_admin', 'company_admin', 'accountant'] },
    ],
  },

  { type: 'separator', label: 'Отчёты' },
  { icon: FileText, label: 'Отчёты', to: ROUTES.REPORTS, roles: ['super_admin', 'company_admin', 'manager', 'accountant'] },
  { icon: Settings, label: 'Настройки', to: ROUTES.SETTINGS, roles: ['super_admin', 'company_admin', 'manager'] },
  // Внутри самого приложения пункт не нужен.
  { icon: Download, label: 'Приложение для ПК', to: ROUTES.DESKTOP_APP, hideInDesktop: true },
];

const limitedRoutesByRole = {
  super_admin: [ROUTES.HOME, ROUTES.TENANTS, ROUTES.SYSTEM_ERRORS, ROUTES.SETTINGS, ROUTES.DESKTOP_APP],
  agent: [ROUTES.HOME, ROUTES.CUSTOMERS, ROUTES.PRODUCTS, ROUTES.SALES, ROUTES.SALE_RETURNS],
  warehouse_worker: [ROUTES.HOME, ROUTES.PRODUCTS, ROUTES.WAREHOUSE_SCAN, ROUTES.SALE_WAREHOUSE_QUEUE, ROUTES.PURCHASE_RECEIVING, ROUTES.DESKTOP_APP],
  warehouse_keeper: [ROUTES.HOME, ROUTES.PRODUCTS, ROUTES.WAREHOUSE_SCAN, ROUTES.SALE_WAREHOUSE_QUEUE, ROUTES.PURCHASE_RECEIVING, ROUTES.DESKTOP_APP],
  driver: [ROUTES.HOME, ROUTES.PURCHASE_DELIVERIES],
  cashier: [ROUTES.HOME, ROUTES.CASHIER_DESK, ROUTES.CUSTOMERS, ROUTES.PRODUCTS, ROUTES.SALES, ROUTES.SALE_RETURNS, ROUTES.DESKTOP_APP],
};

const limitedSeparatorsByRole = {
  super_admin: [],
  agent: ['Документы'],
  warehouse_worker: ['Документы'],
  warehouse_keeper: ['Документы'],
  driver: ['Документы'],
  cashier: ['Справочники', 'Документы'],
};

const AppSidebar = ({ collapsed, isMobile = false }) => {
  const dispatch = useDispatch();
  const location = useLocation();
  const currentUser = useSelector(selectCurrentUser);
  const role = currentUser?.role;

  // Определяем, какие группы открыты по умолчанию — те, чей дочерний маршрут активен
  const getDefaultOpen = () => {
    const openSet = new Set();
    menuItems.forEach((item) => {
      if (item.type === 'group') {
        const childActive = item.items?.some(
          (child) => location.pathname === child.to || location.pathname.startsWith(child.to + '/')
        );
        if (childActive) openSet.add(item.id);
      }
    });
    return openSet;
  };

  const [openGroups, setOpenGroups] = useState(getDefaultOpen);

  const toggleGroup = (id) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const limitedRoutes = limitedRoutesByRole[role];
  const limitedSeparators = limitedSeparatorsByRole[role];

  const handleNavigate = () => {
    if (isMobile) {
      dispatch(setSidebarCollapsed(true));
    }
  };

  // Все адреса меню, включая вложенные пункты групп.
  const allLinks = useMemo(
    () => menuItems.flatMap((item) => (item.type === 'group' ? item.items.map((child) => child.to) : item.to || [])),
    []
  );

  // Подсвечиваем только самое точное совпадение. Иначе на /sales/returns
  // горел бы и «Список продаж» (/sales), потому что это префикс адреса.
  const activeLink = useMemo(() => {
    const matches = allLinks.filter(
      (to) => location.pathname === to || (to !== '/' && location.pathname.startsWith(to + '/'))
    );

    return matches.sort((left, right) => right.length - left.length)[0] || null;
  }, [allLinks, location.pathname]);

  const isLinkActive = (to) => to === activeLink;

  const isGroupActive = (group) =>
    group.items?.some((child) => isLinkActive(child.to));

  const canShowItem = (item) => {
    if (item.hideInDesktop && isDesktopApp()) return false;
    // Роль-ограничение на сам пункт
    if (item.roles && !item.roles.includes(role)) return false;
    // Список разрешённых маршрутов для роли
    if (item.to && limitedRoutes && !limitedRoutes.includes(item.to)) return false;
    return true;
  };

  const canShowGroup = (group) => {
    if (group.roles && !group.roles.includes(role)) return false;
    if (group.hiddenRoles && group.hiddenRoles.includes(role)) return false;
    // Группа видна, если хоть один дочерний пункт виден
    const hasVisible = group.items?.some((child) => {
      if (child.roles && !child.roles.includes(role)) return false;
      if (limitedRoutes && !limitedRoutes.includes(child.to)) return false;
      return true;
    });
    return hasVisible;
  };

  return (
    <aside className={`${styles.sidebar} ${collapsed ? styles.collapsed : ''} ${isMobile ? styles.mobile : ''}`}>
      <div className={styles.logo}>
        <span>{collapsed ? 'КМ' : 'КАМПА'}</span>
      </div>

      <nav className={styles.nav}>
        {menuItems.map((item, index) => {
          /* ── Разделитель ── */
          if (item.type === 'separator') {
            if (limitedSeparators && !limitedSeparators.includes(item.label)) return null;
            if (collapsed) return null;
            return (
              <div key={index} className={styles.separator}>
                {item.label}
              </div>
            );
          }

          /* ── Сворачиваемая группа ── */
          if (item.type === 'group') {
            if (!canShowGroup(item)) return null;

            const isOpen = openGroups.has(item.id);
            const isActive = isGroupActive(item);
            const Icon = item.icon;

            // Видимые дочерние пункты
            const visibleChildren = item.items?.filter((child) => {
              if (child.roles && !child.roles.includes(role)) return false;
              if (limitedRoutes && !limitedRoutes.includes(child.to)) return false;
              return true;
            });

            if (!visibleChildren?.length) return null;

            return (
              <div key={item.id} className={styles.group}>
                <button
                  type="button"
                  className={`${styles.groupHeader} ${isActive && !isOpen ? styles.active : ''}`}
                  onClick={() => !collapsed && toggleGroup(item.id)}
                  title={collapsed ? item.label : undefined}
                >
                  <Icon className={styles.groupIcon} />
                  {!collapsed && (
                    <>
                      <span className={styles.groupLabel}>{item.label}</span>
                      <ChevronDown
                        size={14}
                        className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ''}`}
                      />
                    </>
                  )}
                </button>

                {/* Дочерние ссылки — в свёрнутом сайдбаре скрываем */}
                {!collapsed && isOpen && (
                  <div className={styles.groupChildren}>
                    {visibleChildren.map((child) => {
                      const ChildIcon = child.icon;
                      const active = isLinkActive(child.to);
                      return (
                        <Link
                          key={child.to}
                          to={child.to}
                          onClick={handleNavigate}
                          className={`${styles.childLink} ${active ? styles.active : ''}`}
                        >
                          <ChildIcon size={16} />
                          <span>{child.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          /* ── Обычная ссылка ── */
          if (!canShowItem(item)) return null;

          const Icon = item.icon;
          const isActive = isLinkActive(item.to);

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
