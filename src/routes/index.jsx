import { Outlet, createBrowserRouter } from 'react-router-dom';
import MainLayout from '@components/layout/MainLayout';
import ProtectedRoute from '@components/common/ProtectedRoute';
import { ROLES } from '@/constants';

// Разделы, закрытые от кассира: деньги, закупки, склады, компании и сотрудники.
// Прямой URL тоже не поможет — бэкенд эти эндпоинты кассиру не отдаёт.
const withoutCashier = (
  <ProtectedRoute deniedRoles={[ROLES.CASHIER]}>
    <Outlet />
  </ProtectedRoute>
);

import HomePage from '@pages/HomePage';
import CashierDeskPage from '@pages/cashier/CashierDeskPage';
import DesktopAppPage from '@pages/desktop/DesktopAppPage';
import TenantListPage from '@pages/owner/TenantListPage';
import SystemErrorListPage from '@pages/owner/SystemErrorListPage';
import LoginPage from '@pages/auth/LoginPage';
import NotFoundPage from '@pages/NotFoundPage';
import ProfilePage from '@pages/profile/ProfilePage';

import UserListPage from '@pages/users/UserListPage';
import UserCreatePage from '@pages/users/UserCreatePage';
import UserEditPage from '@pages/users/UserEditPage';

import ProductListPage from '@pages/products/ProductListPage';
import ProductCreatePage from '@pages/products/ProductCreatePage';
import ProductEditPage from '@pages/products/ProductEditPage';
import CategoryListPage from '@pages/products/CategoryListPage';

import CompanyListPage from '@pages/companies/CompanyListPage';
import CompanyCreatePage from '@pages/companies/CompanyCreatePage';
import CompanyEditPage from '@pages/companies/CompanyEditPage';

import WarehouseListPage from '@pages/warehouses/WarehouseListPage';
import WarehouseCreatePage from '@pages/warehouses/WarehouseCreatePage';
import WarehouseEditPage from '@pages/warehouses/WarehouseEditPage';
import StockScanPage from '@pages/warehouses/StockScanPage';

import CounterpartyListPage from '@pages/counterparties/CounterpartyListPage';
import CounterpartyCreatePage from '@pages/counterparties/CounterpartyCreatePage';
import CounterpartyEditPage from '@pages/counterparties/CounterpartyEditPage';

import SaleListPage from '@pages/sales/SaleListPage';
import SaleCreatePage from '@pages/sales/SaleCreatePage';
import SaleEditPage from '@pages/sales/SaleEditPage';
import SaleReturnListPage from '@pages/sales/SaleReturnListPage';
import SalePaymentReviewPage from '@pages/sales/SalePaymentReviewPage';
import SaleWarehouseQueuePage from '@pages/sales/SaleWarehouseQueuePage';
import WarehouseSaleDetailPage from '@pages/warehouseWorker/WarehouseSaleDetailPage';

import PurchaseListPage from '@pages/purchases/PurchaseListPage';
import PurchaseCreatePage from '@pages/purchases/PurchaseCreatePage';
import PurchaseEditPage from '@pages/purchases/PurchaseEditPage';
import DriverDeliveriesPage from '@pages/purchases/DriverDeliveriesPage';
import SupplierReturnListPage from '@pages/purchases/SupplierReturnListPage';
import WarehouseReceivingPage from '@pages/purchases/WarehouseReceivingPage';
import WarehousePurchaseReceivingDetailPage from '@pages/warehouseWorker/WarehousePurchaseReceivingDetailPage';

import FinanceOverviewPage from '@pages/finance/FinanceOverviewPage.jsx';
import PaymentListPage from '@pages/finance/PaymentListPage.jsx';
import CashboxListPage from '@pages/finance/CashboxListPage.jsx';
import EmployeeSalaryPage from '@pages/finance/EmployeeSalaryPage.jsx';
import SettingsPage from '@pages/settings/SettingsPage.jsx';

import ReportsPage from '@pages/reports/ReportsPage';
import StockReportPage from '@pages/reports/StockReportPage';
import SalesReportPage from '@pages/reports/SalesReportPage';
import PurchasesReportPage from '@pages/reports/PurchasesReportPage';
import ProfitReportPage from '@pages/reports/ProfitReportPage';
import DebtsReportPage from '@pages/reports/DebtsReportPage';
import MovementsReportPage from '@pages/reports/MovementsReportPage';

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <MainLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <HomePage /> },
      { path: 'profile', element: <ProfilePage /> },
      // Скачать приложение для Windows — нужно всем, кто работает за кассой или складом.
      { path: 'app', element: <DesktopAppPage /> },
      {
        path: 'users',
        element: withoutCashier,
        children: [
          { index: true, element: <UserListPage /> },
          { path: 'create', element: <UserCreatePage /> },
          { path: 'edit/:id', element: <UserEditPage /> },
        ],
      },
      {
        // Клиенты сервиса — только владельцу KAMPA. Бэкенд остальным отдаёт 403.
        path: 'tenants',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}>
            <TenantListPage />
          </ProtectedRoute>
        ),
      },
      {
        // Мониторинг системных ошибок — только SuperAdmin
        path: 'system-errors',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}>
            <SystemErrorListPage />
          </ProtectedRoute>
        ),
      },
      {
        // Касса: за прилавком стоит кассир, руководство может заглянуть.
        path: 'cashier',
        element: (
          <ProtectedRoute
            allowedRoles={[ROLES.CASHIER, ROLES.SUPER_ADMIN, ROLES.COMPANY_ADMIN, ROLES.MANAGER]}
          >
            <CashierDeskPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'products',
        children: [
          { index: true, element: <ProductListPage /> },
          { path: 'create', element: <ProductCreatePage /> },
          { path: 'edit/:id', element: <ProductEditPage /> },
          { path: 'categories', element: <CategoryListPage /> },
        ],
      },
      {
        path: 'companies',
        element: withoutCashier,
        children: [
          { index: true, element: <CompanyListPage /> },
          { path: 'create', element: <CompanyCreatePage /> },
          { path: 'edit/:id', element: <CompanyEditPage /> },
        ],
      },
      {
        path: 'warehouses',
        element: withoutCashier,
        children: [
          { index: true, element: <WarehouseListPage /> },
          { path: 'create', element: <WarehouseCreatePage /> },
          {
            path: 'scan',
            element: (
              <ProtectedRoute
                allowedRoles={['super_admin', 'company_admin', 'manager', 'warehouse_worker', 'warehouse_keeper']}
              >
                <StockScanPage />
              </ProtectedRoute>
            ),
          },
          { path: 'edit/:id', element: <WarehouseEditPage /> },
        ],
      },
      {
        path: 'counterparties',
        children: [
          { index: true, element: <CounterpartyListPage /> },
          { path: 'create', element: <CounterpartyCreatePage /> },
          { path: 'edit/:type/:id', element: <CounterpartyEditPage /> },
        ],
      },
      {
        path: 'customers',
        children: [
          { index: true, element: <CounterpartyListPage partyType="customer" /> },
          { path: 'create', element: <CounterpartyCreatePage partyType="customer" /> },
          { path: 'edit/:id', element: <CounterpartyEditPage partyType="customer" /> },
        ],
      },
      {
        path: 'suppliers',
        element: withoutCashier,
        children: [
          { index: true, element: <CounterpartyListPage partyType="supplier" /> },
          { path: 'create', element: <CounterpartyCreatePage partyType="supplier" /> },
          { path: 'edit/:id', element: <CounterpartyEditPage partyType="supplier" /> },
        ],
      },
      {
        path: 'sales',
        children: [
          { index: true, element: <SaleListPage /> },
          { path: 'create', element: <SaleCreatePage /> },
          { path: 'returns', element: <SaleReturnListPage /> },
          { path: 'warehouse-queue', element: <SaleWarehouseQueuePage /> },
          {
            path: 'payment-review',
            element: (
              <ProtectedRoute allowedRoles={['super_admin', 'company_admin', 'manager']}>
                <SalePaymentReviewPage />
              </ProtectedRoute>
            ),
          },
          {
            path: 'warehouse-queue/view/:id',
            element: (
              <ProtectedRoute allowedRoles={['super_admin', 'company_admin', 'manager', 'warehouse_worker', 'warehouse_keeper']}>
                <WarehouseSaleDetailPage />
              </ProtectedRoute>
            ),
          },
          { path: 'edit/:id', element: <SaleEditPage /> },
        ],
      },
      {
        path: 'purchases',
        element: withoutCashier,
        children: [
          { index: true, element: <PurchaseListPage /> },
          { path: 'create', element: <PurchaseCreatePage /> },
          { path: 'edit/:id', element: <PurchaseEditPage /> },
          { path: 'deliveries', element: <DriverDeliveriesPage /> },
          { path: 'receiving', element: <WarehouseReceivingPage /> },
          {
            path: 'receiving/view/:id',
            element: (
              <ProtectedRoute allowedRoles={['super_admin', 'company_admin', 'manager', 'warehouse_worker', 'warehouse_keeper']}>
                <WarehousePurchaseReceivingDetailPage />
              </ProtectedRoute>
            ),
          },
          {
            path: 'supplier-returns',
            element: (
              <ProtectedRoute allowedRoles={['super_admin', 'company_admin', 'manager']}>
                <SupplierReturnListPage />
              </ProtectedRoute>
            ),
          },
        ],
      },
      {
        path: 'finance',
        element: withoutCashier,
        children: [
          { index: true, element: <FinanceOverviewPage /> },
          { path: 'payments', element: <PaymentListPage /> },
          { path: 'cashboxes', element: <CashboxListPage /> },
          { path: 'salaries', element: <EmployeeSalaryPage /> },
        ],
      },
      {
        path: 'reports',
        children: [
          {
            index: true,
            element: (
              <ProtectedRoute allowedRoles={['super_admin', 'company_admin', 'manager', 'accountant']}>
                <ReportsPage />
              </ProtectedRoute>
            ),
          },
          {
            path: 'stock',
            element: (
              <ProtectedRoute allowedRoles={['super_admin', 'company_admin', 'manager', 'accountant']}>
                <StockReportPage />
              </ProtectedRoute>
            ),
          },
          {
            path: 'sales',
            element: (
              <ProtectedRoute allowedRoles={['super_admin', 'company_admin', 'manager', 'accountant']}>
                <SalesReportPage />
              </ProtectedRoute>
            ),
          },
          {
            path: 'purchases',
            element: (
              <ProtectedRoute allowedRoles={['super_admin', 'company_admin', 'manager', 'accountant']}>
                <PurchasesReportPage />
              </ProtectedRoute>
            ),
          },
          {
            path: 'profit',
            element: (
              <ProtectedRoute allowedRoles={['super_admin', 'company_admin', 'manager', 'accountant']}>
                <ProfitReportPage />
              </ProtectedRoute>
            ),
          },
          {
            path: 'debts',
            element: (
              <ProtectedRoute allowedRoles={['super_admin', 'company_admin', 'manager', 'accountant']}>
                <DebtsReportPage />
              </ProtectedRoute>
            ),
          },
          {
            path: 'movements',
            element: (
              <ProtectedRoute allowedRoles={['super_admin', 'company_admin', 'manager', 'accountant']}>
                <MovementsReportPage />
              </ProtectedRoute>
            ),
          },
        ],
      },
      {
        // На странице лежат реквизиты компании (ИНН, название, телефон MBank),
        // поэтому маршрут закрыт ролями, а не только авторизацией: раньше её
        // открывал прямым URL любой сотрудник, включая водителя.
        path: 'settings',
        element: (
          <ProtectedRoute allowedRoles={['super_admin', 'company_admin']}>
            <SettingsPage />
          </ProtectedRoute>
        ),
      },
    ],
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
], {
  // Поведение будущей версии роутера включаем сразу: без явного выбора он
  // пишет предупреждения в консоль на каждой странице.
  future: {
    v7_relativeSplatPath: true,
    v7_fetcherPersist: true,
    v7_normalizeFormMethod: true,
    v7_partialHydration: true,
    v7_skipActionErrorRevalidation: true,
  },
});
