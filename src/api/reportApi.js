import { apiSlice } from './apiSlice';

export const reportApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    // Отчет по продажам
    getSalesReport: builder.query({
      query: (params) => ({
        url: '/reports/sales/',
        params,
      }),
      providesTags: ['Report'],
    }),

    // Отчет по закупкам
    getPurchasesReport: builder.query({
      query: (params) => ({
        url: '/reports/purchases/',
        params,
      }),
      providesTags: ['Report'],
    }),

    // Отчет по прибыли
    getProfitReport: builder.query({
      query: (params) => ({
        url: '/reports/profit/',
        params,
      }),
      providesTags: ['Report'],
    }),

    // Отчет по остаткам
    getStockReport: builder.query({
      query: (params) => ({
        url: '/reports/stock/',
        params,
      }),
      providesTags: ['Report'],
    }),

    // Отчет по задолженностям
    getDebtsReport: builder.query({
      query: (params) => ({
        url: '/reports/debts/',
        params,
      }),
      providesTags: ['Report'],
    }),

    // Отчет о движении денежных средств
    getCashFlowReport: builder.query({
      query: (params) => ({
        url: '/reports/cash_flow/',
        params,
      }),
      providesTags: ['Report'],
    }),

    // Отчет по товарам (продажи по товарам)
    getProductSalesReport: builder.query({
      query: (params) => ({
        url: '/reports/product_sales/',
        params,
      }),
      providesTags: ['Report'],
    }),

    // Отчет по контрагентам
    getCounterpartyReport: builder.query({
      query: (params) => ({
        url: '/reports/counterparty/',
        params,
      }),
      providesTags: ['Report'],
    }),

    // ABC анализ
    getABCAnalysis: builder.query({
      query: (params) => ({
        url: '/reports/abc_analysis/',
        params,
      }),
      providesTags: ['Report'],
    }),

    // Отчет по категориям
    getCategoryReport: builder.query({
      query: (params) => ({
        url: '/reports/category/',
        params,
      }),
      providesTags: ['Report'],
    }),

    // Дашборд (общая статистика)
    getDashboardStats: builder.query({
      query: (params) => ({
        url: '/reports/dashboard/',
        params,
      }),
      providesTags: ['Report'],
    }),

    getDashboard: builder.query({
      query: () => ({
        url: '/dashboard/',
      }),
      providesTags: ['Report'],
    }),

    // Экспорт отчета
    exportReport: builder.mutation({
      query: ({ reportType, format = 'excel', ...params }) => ({
        url: `/reports/${reportType}/`,
        method: 'GET',
        params: { ...params, export: format },
        responseHandler: (response) => response.blob(),
      }),
    }),
  }),
});

export const {
  useGetSalesReportQuery,
  useGetPurchasesReportQuery,
  useGetProfitReportQuery,
  useGetStockReportQuery,
  useGetDebtsReportQuery,
  useGetCashFlowReportQuery,
  useGetProductSalesReportQuery,
  useGetCounterpartyReportQuery,
  useGetABCAnalysisQuery,
  useGetCategoryReportQuery,
  useGetDashboardQuery,
  useGetDashboardStatsQuery,
  useExportReportMutation,
} = reportApi;
