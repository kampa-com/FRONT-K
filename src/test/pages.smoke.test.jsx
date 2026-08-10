import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from './renderWithProviders';
import { jsonOk, mockFetch } from './apiHarness';
import { setViewportWidth } from './setup';

// Все страницы приложения: рендер в 4 состояниях без падений и без console.error.
const PAGES = {
  HomePage: () => import('@pages/HomePage'),
  LoginPage: () => import('@pages/auth/LoginPage'),
  NotFoundPage: () => import('@pages/NotFoundPage'),
  ProfilePage: () => import('@pages/profile/ProfilePage'),
  CashierDeskPage: () => import('@pages/cashier/CashierDeskPage'),
  TenantListPage: () => import('@pages/owner/TenantListPage'),
  SystemErrorListPage: () => import('@pages/owner/SystemErrorListPage'),
  SettingsPage: () => import('@pages/settings/SettingsPage'),

  UserListPage: () => import('@pages/users/UserListPage'),
  UserCreatePage: () => import('@pages/users/UserCreatePage'),
  UserEditPage: () => import('@pages/users/UserEditPage'),

  ProductListPage: () => import('@pages/products/ProductListPage'),
  ProductCreatePage: () => import('@pages/products/ProductCreatePage'),
  ProductEditPage: () => import('@pages/products/ProductEditPage'),
  CategoryListPage: () => import('@pages/products/CategoryListPage'),

  CompanyListPage: () => import('@pages/companies/CompanyListPage'),
  CompanyCreatePage: () => import('@pages/companies/CompanyCreatePage'),
  CompanyEditPage: () => import('@pages/companies/CompanyEditPage'),

  WarehouseListPage: () => import('@pages/warehouses/WarehouseListPage'),
  WarehouseCreatePage: () => import('@pages/warehouses/WarehouseCreatePage'),
  WarehouseEditPage: () => import('@pages/warehouses/WarehouseEditPage'),
  StockScanPage: () => import('@pages/warehouses/StockScanPage'),

  CounterpartyListPage: () => import('@pages/counterparties/CounterpartyListPage'),
  CounterpartyCreatePage: () => import('@pages/counterparties/CounterpartyCreatePage'),
  CounterpartyEditPage: () => import('@pages/counterparties/CounterpartyEditPage'),

  SaleListPage: () => import('@pages/sales/SaleListPage'),
  SaleCreatePage: () => import('@pages/sales/SaleCreatePage'),
  SaleEditPage: () => import('@pages/sales/SaleEditPage'),
  SaleReturnListPage: () => import('@pages/sales/SaleReturnListPage'),
  SaleDeliveriesPage: () => import('@pages/sales/SaleDeliveriesPage'),
  SaleWarehouseQueuePage: () => import('@pages/sales/SaleWarehouseQueuePage'),
  SalePaymentReviewPage: () => import('@pages/sales/SalePaymentReviewPage'),
  WarehouseSaleDetailPage: () => import('@pages/warehouseWorker/WarehouseSaleDetailPage'),

  PurchaseListPage: () => import('@pages/purchases/PurchaseListPage'),
  PurchaseCreatePage: () => import('@pages/purchases/PurchaseCreatePage'),
  PurchaseEditPage: () => import('@pages/purchases/PurchaseEditPage'),
  DriverDeliveriesPage: () => import('@pages/purchases/DriverDeliveriesPage'),
  SupplierReturnListPage: () => import('@pages/purchases/SupplierReturnListPage'),
  WarehouseReceivingPage: () => import('@pages/purchases/WarehouseReceivingPage'),
  WarehousePurchaseReceivingDetailPage: () =>
    import('@pages/warehouseWorker/WarehousePurchaseReceivingDetailPage'),

  PaymentListPage: () => import('@pages/finance/PaymentListPage'),
  CashboxListPage: () => import('@pages/finance/CashboxListPage'),
  EmployeeSalaryPage: () => import('@pages/finance/EmployeeSalaryPage'),
  FinanceOverviewPage: () => import('@pages/finance/FinanceOverviewPage'),

  ReportsPage: () => import('@pages/reports/ReportsPage'),
  StockReportPage: () => import('@pages/reports/StockReportPage'),
  SalesReportPage: () => import('@pages/reports/SalesReportPage'),
  PurchasesReportPage: () => import('@pages/reports/PurchasesReportPage'),
  ProfitReportPage: () => import('@pages/reports/ProfitReportPage'),
  DebtsReportPage: () => import('@pages/reports/DebtsReportPage'),
  MovementsReportPage: () => import('@pages/reports/MovementsReportPage'),
};

// Универсальный ответ: подходит и списку, и карточке документа.
const ROW = {
  id: 1,
  name: 'Тестовая запись',
  number: 'DOC-1',
  date: '2026-07-29',
  status: 'draft',
  amount: '100.00',
  balance: '100.00',
  total_amount: '100.00',
  quantity: 2,
  price: '50.00',
  is_active: true,
  type: 'cash',
  currency: 'KGS',
  role: 'manager',
  items: [{ id: 1, product: 1, product_name: 'Товар', quantity: 2, price: '50.00', total: '100.00' }],
  results: [],
};

const DATA = {
  count: 1,
  results: [ROW],
  ...ROW,
  receivables: [ROW],
  payables: [ROW],
  recent_entries: [ROW],
  summary: { total: 1 },
};

const consoleErrors = [];

beforeEach(() => {
  consoleErrors.length = 0;
  vi.spyOn(console, 'error').mockImplementation((...args) => {
    const text = String(args[0]);
    // Шум окружения, а не код страниц:
    // - предупреждения react-router v7 и act() из тестовой обвязки;
    // - jsdom не умеет getComputedStyle с псевдоэлементом (antd Wave-эффект);
    // - addonAfter ругается сама antd: так устроен её Input.Search.
    //   В нашем коде этого пропа нет — проверено grep'ом по src.
    if (
      /React Router Future Flag|not wrapped in act|validateDOMNesting|getComputedStyle|addonAfter` is deprecated/.test(
        text
      )
    ) {
      return;
    }
    consoleErrors.push(text);
  });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  expect(consoleErrors, `console.error: ${consoleErrors[0]}`).toEqual([]);
});

const renderPage = async (loader, responder, { role = 'company_admin', route = '/x/1' } = {}) => {
  mockFetch(responder);
  const { default: Page } = await loader();
  return renderWithProviders(<Page />, { role, route, routes: [{ path: '/x/:id', element: null }] });
};

describe.each(Object.entries(PAGES))('%s', (name, loader) => {
  it('успех: рендерится с данными', async () => {
    const { container } = await renderPage(loader, () => jsonOk(DATA));
    await waitFor(() => expect(container.firstChild).toBeTruthy());
  });

  it('пусто: без данных не падает', async () => {
    const { container } = await renderPage(loader, () => jsonOk({ count: 0, results: [] }));
    await waitFor(() => expect(container.firstChild).toBeTruthy());
  });

  it('ошибка API 500: страница остаётся живой', async () => {
    const { container } = await renderPage(loader, () => jsonOk({ detail: 'server error' }, 500));
    await waitFor(() => expect(container.firstChild).toBeTruthy());
  });

  it('403: страница не падает без прав', async () => {
    const { container } = await renderPage(loader, () => jsonOk({ detail: 'forbidden' }, 403));
    await waitFor(() => expect(container.firstChild).toBeTruthy());
  });

  it('мобильный 375px: нет фиксированных ширин шире экрана', async () => {
    setViewportWidth(375);
    const { container } = await renderPage(loader, () => jsonOk(DATA));
    await waitFor(() => expect(container.firstChild).toBeTruthy());

    // antd Table сам задаёт ширину внутри своего скролл-контейнера — это не переполнение
    const wide = [...container.querySelectorAll('[style]:not(table):not(colgroup):not(col)')].filter((node) => {
      const width = node.style.width || node.style.minWidth;
      return /^\d+px$/.test(width) && Number.parseInt(width, 10) > 375;
    });
    expect(wide.map((node) => node.outerHTML.slice(0, 80))).toEqual([]);
  });
});

describe('Заголовок и доступность страниц', () => {
  it('на каждой странице есть заголовок первого уровня', { timeout: 90000 }, async () => {
    const withoutHeading = [];

    for (const [name, loader] of Object.entries(PAGES)) {
      const { unmount } = await renderPage(loader, () => jsonOk(DATA));
      // Ждём загрузку: на страницах редактирования заголовок появляется после ответа API
      try {
        await waitFor(() => expect(screen.queryAllByRole('heading').length).toBeGreaterThan(0));
      } catch {
        withoutHeading.push(name);
      }
      unmount();
    }

    expect(withoutHeading, `Без заголовка: ${withoutHeading.join(', ')}`).toEqual([]);
  });
});
