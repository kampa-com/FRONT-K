import { apiSlice } from './apiSlice';

export const financeApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    // ===== Платежи =====

    // Получить список платежей
    getPayments: builder.query({
      query: (params) => ({
        url: '/payments/',
        params,
      }),
      providesTags: ['Payment'],
    }),

    // Получить платеж по ID
    getPaymentById: builder.query({
      query: (id) => `/payments/${id}/`,
      providesTags: (result, error, id) => [{ type: 'Payment', id }],
    }),

    // Создать платеж
    createPayment: builder.mutation({
      query: (data) => ({
        url: '/payments/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: [
        'Payment',
        'Cashbox',
        'Sale',
        'Purchase',
        'FinanceTransaction',
        'Customer',
        'Supplier',
        'Report',
      ],
    }),

    // Обновить платеж
    updatePayment: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/payments/${id}/`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'Payment', id },
        'Cashbox',
        'Sale',
        'Purchase',
        'FinanceTransaction',
        'Customer',
        'Supplier',
        'Report',
      ],
    }),

    // Удалить платеж
    deletePayment: builder.mutation({
      query: (id) => ({
        url: `/payments/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: [
        'Payment',
        'Cashbox',
        'Sale',
        'Purchase',
        'FinanceTransaction',
        'Customer',
        'Supplier',
        'Report',
      ],
    }),

    // ===== Кассы =====

    // Получить список касс
    getCashboxes: builder.query({
      query: (params) => ({
        url: '/cashboxes/',
        params,
      }),
      providesTags: ['Cashbox'],
    }),

    // Получить кассу по ID
    getCashboxById: builder.query({
      query: (id) => `/cashboxes/${id}/`,
      providesTags: (result, error, id) => [{ type: 'Cashbox', id }],
    }),

    // Создать кассу
    createCashbox: builder.mutation({
      query: (data) => ({
        url: '/cashboxes/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Cashbox'],
    }),

    // Обновить кассу
    updateCashbox: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/cashboxes/${id}/`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Cashbox', id }],
    }),

    // Удалить кассу
    deleteCashbox: builder.mutation({
      query: (id) => ({
        url: `/cashboxes/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Cashbox'],
    }),

    // Получить баланс кассы
    getCashboxBalance: builder.query({
      query: (id) => `/cashboxes/${id}/balance/`,
      providesTags: (result, error, id) => [{ type: 'Cashbox', id }],
    }),

    // Получить историю операций по кассе
    getCashboxHistory: builder.query({
      query: ({ id, ...params }) => ({
        url: `/cashboxes/${id}/history/`,
        params,
      }),
      providesTags: (result, error, { id }) => [{ type: 'Cashbox', id }, 'Payment'],
    }),

    // Перенос между кассами
    transferBetweenCashboxes: builder.mutation({
      query: (data) => ({
        url: '/cashboxes/transfer/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Cashbox', 'Payment'],
    }),

    getTransactions: builder.query({
      query: (params) => ({
        url: '/transactions/',
        params,
      }),
      providesTags: ['FinanceTransaction'],
    }),

    getTransactionById: builder.query({
      query: (id) => `/transactions/${id}/`,
      providesTags: (result, error, id) => [{ type: 'FinanceTransaction', id }],
    }),

    getExpenses: builder.query({
      query: (params) => ({
        url: '/expenses/',
        params,
      }),
      providesTags: ['Expense'],
    }),

    createExpense: builder.mutation({
      query: (data) => ({
        url: '/expenses/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Expense', 'Payment', 'Cashbox', 'FinanceTransaction', 'Report'],
    }),

    getSaleExpenses: builder.query({
      query: (params) => ({
        url: '/sale-expenses/',
        params,
      }),
      providesTags: ['SaleExpense'],
    }),

    getSaleExpensesBySale: builder.query({
      query: (saleId) => `/sales/${saleId}/expenses/`,
      providesTags: (result, error, saleId) => [{ type: 'SaleExpense', id: `SALE-${saleId}` }],
    }),

    createSaleExpense: builder.mutation({
      query: (data) => ({
        url: '/sale-expenses/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, { sale }) => [
        'SaleExpense',
        { type: 'SaleExpense', id: `SALE-${sale}` },
        { type: 'Sale', id: sale },
        'Sale',
      ],
    }),

    deleteSaleExpense: builder.mutation({
      query: ({ id }) => ({
        url: `/sale-expenses/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: (result, error, { sale }) => [
        'SaleExpense',
        ...(sale ? [{ type: 'SaleExpense', id: `SALE-${sale}` }, { type: 'Sale', id: sale }] : []),
        'Sale',
      ],
    }),

    getEmployeeSalaries: builder.query({
      query: (params) => ({
        url: '/employee-salaries/',
        params,
      }),
      providesTags: ['EmployeeSalary'],
    }),

    createEmployeeSalary: builder.mutation({
      query: (data) => ({
        url: '/employee-salaries/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['EmployeeSalary', 'Cashbox', 'FinanceTransaction'],
    }),

    updateEmployeeSalary: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/employee-salaries/${id}/`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'EmployeeSalary', id },
        'EmployeeSalary',
        'Cashbox',
        'FinanceTransaction',
      ],
    }),

    getCurrentShift: builder.query({
      query: (params) => ({
        url: '/cash-shifts/current/',
        params,
      }),
      providesTags: ['CashShift'],
    }),

    openShift: builder.mutation({
      query: (data) => ({
        url: '/cash-shifts/open/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['CashShift'],
    }),

    closeShift: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/cash-shifts/${id}/close/`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['CashShift', 'Payment', 'FinanceTransaction'],
    }),

    getXReport: builder.query({
      query: (id) => `/cash-shifts/${id}/x_report/`,
      providesTags: (result, error, id) => [{ type: 'CashShift', id: `X-REPORT-${id}` }],
    }),

    getCashOperations: builder.query({
      query: (params) => ({
        url: '/cash-operations/',
        params,
      }),
      providesTags: ['CashOperation'],
    }),

    createCashOperation: builder.mutation({
      query: (data) => ({
        url: '/cash-operations/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['CashOperation', 'CashShift', 'Cashbox', 'FinanceTransaction'],
    }),
  }),
});

export const {
  // Платежи
  useGetPaymentsQuery,
  useGetPaymentByIdQuery,
  useCreatePaymentMutation,
  useUpdatePaymentMutation,
  useDeletePaymentMutation,

  // Кассы
  useGetCashboxesQuery,
  useGetCashboxByIdQuery,
  useCreateCashboxMutation,
  useUpdateCashboxMutation,
  useDeleteCashboxMutation,
  useGetCashboxBalanceQuery,
  useGetCashboxHistoryQuery,
  useTransferBetweenCashboxesMutation,
  useGetTransactionsQuery,
  useGetTransactionByIdQuery,
  useGetExpensesQuery,
  useCreateExpenseMutation,
  useGetSaleExpensesQuery,
  useGetSaleExpensesBySaleQuery,
  useCreateSaleExpenseMutation,
  useDeleteSaleExpenseMutation,
  useGetEmployeeSalariesQuery,
  useCreateEmployeeSalaryMutation,
  useUpdateEmployeeSalaryMutation,

  // Кассовые смены
  useGetCurrentShiftQuery,
  useLazyGetCurrentShiftQuery,
  useOpenShiftMutation,
  useCloseShiftMutation,
  useGetXReportQuery,
  useLazyGetXReportQuery,
  useGetCashOperationsQuery,
  useCreateCashOperationMutation,
} = financeApi;
