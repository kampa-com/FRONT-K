export const CASES = [
  // ─── Платежи ───────────────────────────────────────────────────────────────
  {
    name: 'getPayments',
    arg: { page: 1, direction: 'in', date_from: '2026-07-01' },
    path: '/payments/',
    query: { page: '1', direction: 'in', date_from: '2026-07-01' },
  },
  { name: 'getPaymentById', arg: 61, path: '/payments/61/' },
  {
    name: 'createPayment',
    arg: { date: '2026-07-29', cashbox: 1, direction: 'in', method: 'cash', amount: '500.00' },
    method: 'POST',
    path: '/payments/',
    body: { date: '2026-07-29', cashbox: 1, direction: 'in', method: 'cash', amount: '500.00' },
  },
  {
    name: 'updatePayment',
    arg: { id: 61, amount: '600.00' },
    method: 'PUT',
    path: '/payments/61/',
    body: { amount: '600.00' },
  },
  { name: 'deletePayment', arg: 61, method: 'DELETE', path: '/payments/61/' },

  // ─── Кассы ─────────────────────────────────────────────────────────────────
  { name: 'getCashboxes', arg: { page_size: 200 }, path: '/cashboxes/', query: { page_size: '200' } },
  { name: 'getCashboxById', arg: 1, path: '/cashboxes/1/' },
  {
    name: 'createCashbox',
    arg: { name: 'Основная касса', type: 'cash', currency: 'KGS', is_active: true },
    method: 'POST',
    path: '/cashboxes/',
    body: { name: 'Основная касса', type: 'cash', currency: 'KGS', is_active: true },
  },
  {
    name: 'updateCashbox',
    arg: { id: 1, name: 'Касса №1' },
    method: 'PUT',
    path: '/cashboxes/1/',
    body: { name: 'Касса №1' },
  },
  { name: 'deleteCashbox', arg: 1, method: 'DELETE', path: '/cashboxes/1/' },
  { name: 'getCashboxBalance', arg: 1, path: '/cashboxes/1/balance/' },
  {
    name: 'getCashboxHistory',
    arg: { id: 1, page: 2, page_size: 20 },
    path: '/cashboxes/1/history/',
    query: { page: '2', page_size: '20' },
  },
  {
    name: 'transferBetweenCashboxes',
    arg: { from_cashbox: 1, to_cashbox: 2, amount: '1000.00' },
    method: 'POST',
    path: '/cashboxes/transfer/',
    body: { from_cashbox: 1, to_cashbox: 2, amount: '1000.00' },
  },

  // ─── Движения и расходы ────────────────────────────────────────────────────
  {
    name: 'getTransactions',
    arg: { date_from: '2026-07-01', date_to: '2026-07-31', page_size: 1000, ordering: '-date' },
    path: '/transactions/',
    query: { date_from: '2026-07-01', date_to: '2026-07-31', page_size: '1000', ordering: '-date' },
  },
  { name: 'getTransactionById', arg: 71, path: '/transactions/71/' },
  { name: 'getExpenses', arg: { ordering: '-date' }, path: '/expenses/', query: { ordering: '-date' } },
  {
    name: 'createExpense',
    arg: { date: '2026-07-29', cashbox: 1, method: 'cash', amount: '250.00', note: 'обед' },
    method: 'POST',
    path: '/expenses/',
    body: { date: '2026-07-29', cashbox: 1, method: 'cash', amount: '250.00', note: 'обед' },
  },

  // ─── Расходы по продажам ───────────────────────────────────────────────────
  { name: 'getSaleExpenses', arg: { page: 1 }, path: '/sale-expenses/', query: { page: '1' } },
  { name: 'getSaleExpensesBySale', arg: 21, path: '/sales/21/expenses/' },
  {
    name: 'createSaleExpense',
    arg: { sale: 21, amount: '300.00', note: 'грузчик' },
    method: 'POST',
    path: '/sale-expenses/',
    body: { sale: 21, amount: '300.00', note: 'грузчик' },
  },
  {
    name: 'deleteSaleExpense',
    arg: { id: 81, sale: 21 },
    method: 'DELETE',
    path: '/sale-expenses/81/',
  },

  // ─── Зарплаты ──────────────────────────────────────────────────────────────
  { name: 'getEmployeeSalaries', arg: { page: 1 }, path: '/employee-salaries/', query: { page: '1' } },
  {
    name: 'createEmployeeSalary',
    arg: { employee: 9, amount: '20000.00', cashbox: 1 },
    method: 'POST',
    path: '/employee-salaries/',
    body: { employee: 9, amount: '20000.00', cashbox: 1 },
  },
  {
    name: 'updateEmployeeSalary',
    arg: { id: 91, status: 'paid' },
    method: 'PATCH',
    path: '/employee-salaries/91/',
    body: { status: 'paid' },
  },
  // ─── Кассовые смены ────────────────────────────────────────────────────────
  { name: 'getCurrentShift', arg: { cashbox: 1 }, path: '/cash-shifts/current/', query: { cashbox: '1' } },
  {
    name: 'openShift',
    arg: { cashbox: 1, opening_amount: '5000.00' },
    method: 'POST',
    path: '/cash-shifts/open/',
    body: { cashbox: 1, opening_amount: '5000.00' },
  },
  {
    name: 'closeShift',
    arg: { id: 3, closing_amount: '15000.00' },
    method: 'POST',
    path: '/cash-shifts/3/close/',
    body: { closing_amount: '15000.00' },
  },
  { name: 'getXReport', arg: 3, path: '/cash-shifts/3/x_report/' },
  { name: 'getCashOperations', arg: { shift: 3 }, path: '/cash-operations/', query: { shift: '3' } },
  {
    name: 'createCashOperation',
    arg: { shift: 3, type: 'deposit', amount: '1000.00' },
    method: 'POST',
    path: '/cash-operations/',
    body: { shift: 3, type: 'deposit', amount: '1000.00' },
  },
];
