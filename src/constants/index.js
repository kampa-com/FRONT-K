export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || '/api';

export const APP_NAME = 'КАМПА';

export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  COMPANY_ADMIN: 'company_admin',
  MANAGER: 'manager',
  ACCOUNTANT: 'accountant',
  EMPLOYEE: 'employee',
  DRIVER: 'driver',
  WAREHOUSE_WORKER: 'warehouse_worker',
  WAREHOUSE_KEEPER: 'warehouse_keeper',
  AGENT: 'agent',
  CASHIER: 'cashier',
};

export const DOCUMENT_STATUS = {
  DRAFT: 'draft',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

export const COUNTERPARTY_TYPE = {
  CLIENT: 'client',
  SUPPLIER: 'supplier',
  BOTH: 'both',
};

export const DOCUMENT_TYPE = {
  SALE: 'sale',
  PURCHASE: 'purchase',
  SALE_RETURN: 'sale_return',
  PURCHASE_RETURN: 'purchase_return',
  TRANSFER: 'transfer',
  WRITE_OFF: 'write_off',
};

export const PAYMENT_TYPE = {
  INCOME: 'income',
  EXPENSE: 'expense',
  TRANSFER: 'transfer',
};

export const PAYMENT_STATUS = {
  PENDING: 'pending',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

// Токены дизайн-системы для JS-потребителей (графики recharts, canvas и т.п.).
// Значения синхронизированы с src/assets/styles/variables.scss.
export const THEME_COLORS = {
  primary: '#3e7cb1',
  primaryHover: '#5590c5',
  success: '#34d399',
  danger: '#f87171',
  warning: '#fbbf24',
  border: '#2a2e33',
  bgCard: '#15181d',
  bgElevated: '#1b1f24',
  textPrimary: '#e6e1d6',
  textSecondary: '#b7bdc6',
  textMuted: '#7e858e',
};

export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_PAGE_SIZE: 10,
  PAGE_SIZE_OPTIONS: [10, 20, 50, 100],
};

export const DATE_FORMATS = {
  DATE: 'DD.MM.YYYY',
  DATETIME: 'DD.MM.YYYY HH:mm',
  TIME: 'HH:mm',
  FULL: 'DD.MM.YYYY HH:mm:ss',
};

export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',

  CASHIER_DESK: '/cashier',
  SETTINGS: '/settings',
  // Страница скачивания приложения КАМПА для Windows
  DESKTOP_APP: '/app',

  // Панель владельца сервиса: компании-клиенты и ошибки
  TENANTS: '/tenants',
  SYSTEM_ERRORS: '/system-errors',

  USERS: '/users',
  USER_CREATE: '/users/create',
  USER_EDIT: '/users/edit',

  COMPANIES: '/companies',
  COMPANY_CREATE: '/companies/create',
  COMPANY_EDIT: '/companies/edit',

  PRODUCTS: '/products',
  PRODUCT_CREATE: '/products/create',
  PRODUCT_EDIT: '/products/edit',
  PRODUCT_CATEGORIES: '/products/categories',

  WAREHOUSES: '/warehouses',
  WAREHOUSE_CREATE: '/warehouses/create',
  WAREHOUSE_EDIT: '/warehouses/edit',
  WAREHOUSE_SCAN: '/warehouses/scan',

  COUNTERPARTIES: '/counterparties',
  COUNTERPARTY_CREATE: '/counterparties/create',
  COUNTERPARTY_EDIT: '/counterparties/edit',
  CUSTOMERS: '/customers',
  CUSTOMER_CREATE: '/customers/create',
  CUSTOMER_EDIT: '/customers/edit',
  SUPPLIERS: '/suppliers',
  SUPPLIER_CREATE: '/suppliers/create',
  SUPPLIER_EDIT: '/suppliers/edit',

  SALES: '/sales',
  SALE_CREATE: '/sales/create',
  SALE_EDIT: '/sales/edit',
  SALE_DELIVERIES: '/sales/deliveries',
  SALE_WAREHOUSE_QUEUE: '/sales/warehouse-queue',
  SALE_WAREHOUSE_VIEW: '/sales/warehouse-queue/view',
  SALE_PAYMENT_REVIEW: '/sales/payment-review',
  SALE_RETURNS: '/sales/returns',

  PURCHASES: '/purchases',
  PURCHASE_CREATE: '/purchases/create',
  PURCHASE_EDIT: '/purchases/edit',
  PURCHASE_DELIVERIES: '/purchases/deliveries',
  PURCHASE_RECEIVING: '/purchases/receiving',
  PURCHASE_RECEIVING_VIEW: '/purchases/receiving/view',
  SUPPLIER_RETURNS: '/purchases/supplier-returns',

  FINANCE: '/finance',
  PAYMENTS: '/finance/payments',
  CASHBOXES: '/finance/cashboxes',
  SALARIES: '/finance/salaries',

  REPORTS: '/reports',
  REPORT_STOCK: '/reports/stock',
  REPORT_SALES: '/reports/sales',
  REPORT_PURCHASES: '/reports/purchases',
  REPORT_PROFIT: '/reports/profit',
  REPORT_MOVEMENTS: '/reports/movements',
  REPORT_DEBTS: '/reports/debts',
  PROFILE: '/profile',
};
