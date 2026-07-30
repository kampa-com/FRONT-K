const PERIOD = { date_from: '2026-07-01', date_to: '2026-07-31' };
const PERIOD_QUERY = { date_from: '2026-07-01', date_to: '2026-07-31' };

export const CASES = [
  { name: 'getSalesReport', arg: PERIOD, path: '/reports/sales/', query: PERIOD_QUERY },
  { name: 'getPurchasesReport', arg: PERIOD, path: '/reports/purchases/', query: PERIOD_QUERY },
  { name: 'getProfitReport', arg: PERIOD, path: '/reports/profit/', query: PERIOD_QUERY },
  { name: 'getStockReport', arg: { warehouse: 3 }, path: '/reports/stock/', query: { warehouse: '3' } },
  { name: 'getDebtsReport', arg: { page_size: 1 }, path: '/reports/debts/', query: { page_size: '1' } },
  { name: 'getCashFlowReport', arg: PERIOD, path: '/reports/cash_flow/', query: PERIOD_QUERY },
  { name: 'getProductSalesReport', arg: PERIOD, path: '/reports/product_sales/', query: PERIOD_QUERY },
  { name: 'getCounterpartyReport', arg: { customer: 5 }, path: '/reports/counterparty/', query: { customer: '5' } },
  { name: 'getABCAnalysis', arg: PERIOD, path: '/reports/abc_analysis/', query: PERIOD_QUERY },
  { name: 'getCategoryReport', arg: PERIOD, path: '/reports/category/', query: PERIOD_QUERY },
  { name: 'getDashboardStats', arg: { period: 'month' }, path: '/reports/dashboard/', query: { period: 'month' } },
  { name: 'getDashboard', arg: undefined, path: '/dashboard/' },
  // Выгрузка: тип отчёта уходит в путь, формат — в query
  {
    name: 'exportReport',
    arg: { reportType: 'debts', format: 'excel', search: 'айбек' },
    path: '/reports/debts/',
    query: { search: 'айбек', export: 'excel' },
  },
];
