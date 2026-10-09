import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import SalesReportPage from '../SalesReportPage';
import ProfitReportPage from '../ProfitReportPage';
import ShiftReportModal from '@/components/features/ShiftReportModal';
import { jsonOk, mockFetch } from '@/test/apiHarness';
import { renderWithProviders } from '@/test/renderWithProviders';

const SALES_REPORT = {
  summary: {
    documents_count: 2,
    discount_amount: '200.00',
    discounted_count: 1,
    total_amount: '2200.00',
    paid_amount: '2200.00',
    balance: '0.00',
  },
  documents: {
    count: 2,
    results: [
      { id: 1, number: 'S-000001', date: '2026-10-09', status: 'completed', discount_amount: '200.00', total_amount: '1000.00', paid_amount: '1000.00', balance: '0.00' },
      { id: 2, number: 'S-000002', date: '2026-10-09', status: 'completed', discount_amount: '0.00', total_amount: '1200.00', paid_amount: '1200.00', balance: '0.00' },
    ],
  },
  top_products: { count: 0, results: [] },
};

const PROFIT_REPORT = {
  summary: { revenue: '2400.00', discount: '200.00', cost: '80.00', profit: '2120.00' },
  items: { count: 0, results: [] },
};

const X_REPORT = {
  total_receipts: 2,
  total_revenue: '2200.00',
  average_receipt: '1100.00',
  discount_total: '200.00',
  discount_receipts: 1,
  revenue_by_method: [],
  operations: [],
};

const respond = () =>
  mockFetch(async (request) => {
    const { pathname } = new URL(request.url);
    if (pathname === '/reports/sales/') return jsonOk(SALES_REPORT);
    if (pathname === '/reports/profit/') return jsonOk(PROFIT_REPORT);
    if (pathname.endsWith('/x_report/')) return jsonOk(X_REPORT);
    return jsonOk({ results: [] });
  });

describe('Скидки в отчётах', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('отчёт по продажам: сумма скидок, число чеков со скидкой и колонка «Скидка»', async () => {
    respond();
    renderWithProviders(<SalesReportPage />, { role: 'manager', route: '/reports/sales' });

    expect(await screen.findByText('Скидки (1 чек.)')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Скидка' })).toBeInTheDocument();
    expect(await screen.findByText('S-000001')).toBeInTheDocument();
  });

  it('отчёт по прибыли показывает скидки отдельной строкой', async () => {
    respond();
    renderWithProviders(<ProfitReportPage />, { role: 'manager', route: '/reports/profit' });

    expect(await screen.findByText('Скидки')).toBeInTheDocument();
  });

  it('X-отчёт смены: число чеков, средний чек и скидки', async () => {
    respond();
    renderWithProviders(
      <ShiftReportModal open shift={{ id: 5 }} type="x" onClose={() => {}} />,
      { role: 'cashier' }
    );

    expect(await screen.findByText('Скидки (1 чек.)')).toBeInTheDocument();
    expect(screen.getByText('200.00 KGS')).toBeInTheDocument();
    expect(screen.getByText('1100.00 KGS')).toBeInTheDocument();
  });
});
