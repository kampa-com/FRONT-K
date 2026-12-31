import {
  AlertTriangle,
  BarChart3,
  Building2,
  Contact,
  Home,
  Package,
  Receipt,
  Settings,
  ShoppingBag,
  ShoppingCart,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { ROUTES } from '@constants';
import { isDesktopApp } from '@/utils/desktopApp';

// Единая карта приложения. Из неё строятся меню слева, вкладки раздела,
// кнопка «Создать» и поиск — чтобы названия и права везде совпадали.
//
// Правило: в меню только разделы, без заголовков и раскрывающихся списков.
// Всё, что внутри раздела, — вкладки вверху страницы.

const OWNERS = ['super_admin', 'company_admin'];
const MANAGERS = [...OWNERS, 'manager'];
const FINANCE = [...MANAGERS, 'accountant'];
const WAREHOUSE = ['warehouse_worker', 'warehouse_keeper'];

// keywords — слова, которыми то же самое называют покупатели программы.
export const SECTIONS = [
  { id: 'home', label: 'Главная', icon: Home, pages: [{ label: 'Главная', to: ROUTES.HOME }] },
  {
    id: 'tenants',
    label: 'Клиенты сервиса',
    icon: Building2,
    pages: [{ label: 'Клиенты сервиса', to: ROUTES.TENANTS, roles: ['super_admin'] }],
  },
  {
    id: 'errors',
    label: 'Ошибки системы',
    icon: AlertTriangle,
    pages: [{ label: 'Ошибки системы', to: ROUTES.SYSTEM_ERRORS, roles: ['super_admin'] }],
  },
  {
    id: 'cashier',
    label: 'Касса',
    icon: Receipt,
    pages: [
      {
        label: 'Касса',
        to: ROUTES.CASHIER_DESK,
        roles: [...MANAGERS, 'cashier'],
        keywords: 'чек пробить смена розница x-отчёт z-отчёт',
      },
    ],
  },
  {
    id: 'sales',
    label: 'Продажи',
    icon: ShoppingCart,
    pages: [
      {
        label: 'Все продажи',
        to: ROUTES.SALES,
        roles: [...MANAGERS, 'agent', 'cashier'],
        keywords: 'заказы накладные реализация чеки',
      },
      {
        label: 'На выгрузку',
        to: ROUTES.SALE_WAREHOUSE_QUEUE,
        roles: [...MANAGERS, ...WAREHOUSE],
        keywords: 'очередь склада отгрузка',
      },
      {
        label: 'Возвраты от клиентов',
        to: ROUTES.SALE_RETURNS,
        roles: [...MANAGERS, 'agent', 'cashier'],
        keywords: 'вернуть возврат товара',
      },
    ],
  },
  {
    id: 'purchases',
    label: 'Закупки',
    icon: ShoppingBag,
    pages: [
      { label: 'Все закупки', to: ROUTES.PURCHASES, roles: MANAGERS, keywords: 'приход поступление поставка' },
      {
        label: 'Доставки',
        to: ROUTES.PURCHASE_DELIVERIES,
        roles: [...MANAGERS, 'driver'],
        keywords: 'водитель машина',
      },
      {
        label: 'Приёмка',
        to: ROUTES.PURCHASE_RECEIVING,
        roles: [...MANAGERS, ...WAREHOUSE],
        keywords: 'принять товар приход на склад',
      },
      { label: 'Возвраты поставщику', to: ROUTES.SUPPLIER_RETURNS, roles: MANAGERS, keywords: 'вернуть брак' },
    ],
  },
  {
    id: 'products',
    label: 'Товары',
    icon: Package,
    pages: [
      { label: 'Список товаров', to: ROUTES.PRODUCTS, keywords: 'номенклатура цены прайс штрихкод этикетки импорт' },
      {
        label: 'Остатки',
        to: ROUTES.REPORT_STOCK,
        roles: FINANCE,
        keywords: 'сколько осталось склад наличие',
      },
      { label: 'Склады', to: ROUTES.WAREHOUSES, roles: MANAGERS, keywords: 'магазины точки' },
      {
        label: 'Сканирование',
        to: ROUTES.WAREHOUSE_SCAN,
        roles: [...MANAGERS, ...WAREHOUSE],
        keywords: 'сканер штрихкод проверить товар',
      },
    ],
  },
  {
    id: 'contacts',
    label: 'Клиенты',
    icon: Contact,
    pages: [
      { label: 'Покупатели', to: ROUTES.CUSTOMERS, hiddenRoles: ['cashier'], keywords: 'клиенты долг должники контакты' },
      { label: 'Поставщики', to: ROUTES.SUPPLIERS, roles: FINANCE, keywords: 'контрагенты контакты' },
    ],
  },
  {
    id: 'money',
    label: 'Деньги',
    icon: Wallet,
    pages: [
      { label: 'Обзор', to: ROUTES.FINANCE, roles: FINANCE, keywords: 'финансы приход расход баланс' },
      { label: 'Платежи', to: ROUTES.PAYMENTS, roles: FINANCE, keywords: 'оплата перевод расходы' },
      { label: 'Кассы и счета', to: ROUTES.CASHBOXES, roles: FINANCE, keywords: 'банк наличные' },
      {
        label: 'Долги',
        to: ROUTES.REPORT_DEBTS,
        roles: FINANCE,
        keywords: 'взаиморасчёты кто должен должники',
      },
      { label: 'Зарплаты', to: ROUTES.SALARIES, roles: [...OWNERS, 'accountant'], keywords: 'выплата сотрудникам' },
    ],
  },
  {
    id: 'reports',
    label: 'Отчёты',
    icon: BarChart3,
    pages: [{ label: 'Отчёты', to: ROUTES.REPORTS, roles: FINANCE, keywords: 'прибыль выручка excel аналитика' }],
  },
  {
    id: 'settings',
    label: 'Настройки',
    icon: Settings,
    // Отделён от рабочих разделов и прижат к низу меню.
    footer: true,
    pages: [
      { label: 'Настройки', to: ROUTES.SETTINGS, roles: OWNERS, keywords: 'компания mbank qr реквизиты тема' },
      { label: 'Сотрудники', to: ROUTES.USERS, roles: MANAGERS, keywords: 'пользователи доступ роли кассир' },
      // Внутри самого приложения пункт не нужен.
      { label: 'Приложение для ПК', to: ROUTES.DESKTOP_APP, hideInDesktop: true, keywords: 'windows печать скачать' },
    ],
  },
];

export const CREATE_ACTIONS = [
  { label: 'Пробить чек', to: ROUTES.CASHIER_DESK, icon: Receipt, roles: [...MANAGERS, 'cashier'], keywords: 'касса' },
  { label: 'Новая продажа', to: ROUTES.SALE_CREATE, icon: ShoppingCart, roles: [...MANAGERS, 'agent'], keywords: 'создать заказ опт' },
  { label: 'Новая закупка', to: ROUTES.PURCHASE_CREATE, icon: ShoppingBag, roles: MANAGERS, keywords: 'создать приход' },
  { label: 'Новый товар', to: ROUTES.PRODUCT_CREATE, icon: Package, roles: MANAGERS, keywords: 'добавить создать' },
  { label: 'Новый клиент', to: ROUTES.CUSTOMER_CREATE, icon: Contact, roles: MANAGERS, keywords: 'добавить покупатель' },
  // Сервер разрешает заводить сотрудников только администраторам. modal — открывается окном поверх страницы.
  { label: 'Новый сотрудник', to: ROUTES.USER_CREATE, icon: UserPlus, roles: OWNERS, modal: 'user', keywords: 'добавить создать пользователь кассир' },
];

// Роли с узким набором экранов: остальное им не показываем, даже если адрес открыт.
const LIMITED_ROUTES = {
  super_admin: [ROUTES.HOME, ROUTES.TENANTS, ROUTES.SYSTEM_ERRORS, ROUTES.SETTINGS, ROUTES.DESKTOP_APP],
  agent: [ROUTES.HOME, ROUTES.CUSTOMERS, ROUTES.PRODUCTS, ROUTES.SALES, ROUTES.SALE_RETURNS, ROUTES.SALE_CREATE],
  warehouse_worker: [ROUTES.HOME, ROUTES.PRODUCTS, ROUTES.WAREHOUSE_SCAN, ROUTES.SALE_WAREHOUSE_QUEUE, ROUTES.PURCHASE_RECEIVING, ROUTES.DESKTOP_APP],
  driver: [ROUTES.HOME, ROUTES.PURCHASE_DELIVERIES],
  cashier: [ROUTES.HOME, ROUTES.CASHIER_DESK, ROUTES.PRODUCTS, ROUTES.SALES, ROUTES.SALE_RETURNS, ROUTES.DESKTOP_APP],
};
LIMITED_ROUTES.warehouse_keeper = LIMITED_ROUTES.warehouse_worker;

const STORE_OWNER = 'super_admin_with_company';

/**
 * Роль для меню. Владелец сервиса, который сам ведёт магазин (привязан к компании),
 * видит все разделы магазина вместе со своей панелью.
 */
export const getNavRole = (user) =>
  user?.role === 'super_admin' && user.company ? STORE_OWNER : user?.role;

const canSee = (page, navRole) => {
  const role = navRole === STORE_OWNER ? 'super_admin' : navRole;
  if (page.hideInDesktop && isDesktopApp()) return false;
  if (page.roles && !page.roles.includes(role)) return false;
  if (page.hiddenRoles?.includes(role)) return false;
  const limited = LIMITED_ROUTES[navRole];
  return !limited || limited.includes(page.to);
};

/** Разделы, доступные роли. Раздел из одной страницы называется её именем. */
export const getSections = (role) =>
  SECTIONS.map((section) => ({ ...section, pages: section.pages.filter((page) => canSee(page, role)) }))
    .filter((section) => section.pages.length > 0)
    .map((section) => {
      const isNarrowed =
        section.pages.length === 1 && SECTIONS.find(({ id }) => id === section.id).pages.length > 1;
      const keepName = ['products', 'contacts'].includes(section.id);
      return {
        ...section,
        label: isNarrowed && !keepName ? section.pages[0].label : section.label,
        to: section.pages[0].to,
      };
    });

// Порядок важности для нижней панели телефона: в неё помещаются четыре раздела.
const MOBILE_ORDER = ['home', 'cashier', 'sales', 'products', 'money', 'purchases', 'reports', 'contacts'];
const MOBILE_MAIN_COUNT = 4;

/** Разделы телефона: main — в нижней панели, more — на листе «Ещё». */
export const getMobileSections = (role) => {
  const sections = getSections(role);
  const rank = ({ id, footer }) => {
    const index = MOBILE_ORDER.indexOf(id);
    if (footer) return MOBILE_ORDER.length + 1;
    return index === -1 ? MOBILE_ORDER.length : index;
  };
  const main = [...sections].sort((left, right) => rank(left) - rank(right)).slice(0, MOBILE_MAIN_COUNT);
  return { main, more: sections.filter((section) => !main.includes(section)) };
};

export const getCreateActions = (role) => CREATE_ACTIONS.filter((action) => canSee(action, role));

/**
 * Раздел и страница по адресу. Берём самое точное совпадение: /sales — начало
 * адреса /sales/returns, а /reports — начало /reports/stock из «Товаров».
 */
export const findActive = (sections, pathname) => {
  let best = null;
  sections.forEach((section) => {
    section.pages.forEach((page) => {
      const matches = pathname === page.to || (page.to !== '/' && pathname.startsWith(`${page.to}/`));
      if (matches && (!best || page.to.length > best.page.to.length)) best = { section, page };
    });
  });
  return best;
};

const normalize = (text) => text.toLowerCase().replace(/ё/g, 'е').trim();

/** Поиск по разделам и действиям: каждое слово запроса должно найтись. */
export const searchNavigation = (role, query) => {
  const entries = [
    ...getCreateActions(role).map((action) => ({ ...action, hint: 'Действие' })),
    ...getSections(role).flatMap((section) =>
      section.pages.map((page) => ({
        ...page,
        icon: section.icon,
        hint: section.pages.length > 1 ? section.label : 'Раздел',
        keywords: `${section.label} ${page.keywords || ''}`,
      }))
    ),
  ];
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return entries;

  // Совпадение в названии важнее совпадения в синонимах.
  const score = (entry) => (words.every((word) => normalize(entry.label).includes(word)) ? 0 : 1);
  return entries
    .filter((entry) => {
      const text = normalize(`${entry.label} ${entry.keywords || ''}`);
      return words.every((word) => text.includes(word));
    })
    .sort((left, right) => score(left) - score(right));
};
