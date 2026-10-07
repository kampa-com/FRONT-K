import { apiSlice } from './apiSlice';

export const saleApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    // Получить список продаж
    getSales: builder.query({
      query: (params) => ({
        url: '/sales/',
        params,
      }),
      providesTags: ['Sale'],
    }),

    // Получить продажу по ID
    getSaleById: builder.query({
      query: (id) => `/sales/${id}/`,
      providesTags: (result, error, id) => [{ type: 'Sale', id }],
    }),

    // Создать продажу
    createSale: builder.mutation({
      query: (data) => ({
        url: '/sales/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Sale', 'Stock', 'Product', 'Customer'],
    }),

    // Обновить продажу
    updateSale: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/sales/${id}/`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'Sale', id },
        'Stock',
        'Product',
        'Customer',
      ],
    }),

    // Удалить продажу
    deleteSale: builder.mutation({
      query: (id) => ({
        url: `/sales/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Sale', 'Stock', 'Product', 'Customer'],
    }),

    setSaleStatus: builder.mutation({
      query: ({ id, status }) => ({
        url: `/sales/${id}/set_status/`,
        method: 'POST',
        body: { status },
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'Sale', id },
        'Sale',
        'Stock',
        'Product',
        'Customer',
        'Payment',
        'FinanceTransaction',
      ],
    }),

    // Подтвердить продажу
    confirmSale: builder.mutation({
      query: (id) => ({
        url: `/sales/${id}/confirm/`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, id) => [
        { type: 'Sale', id },
        'Sale',
        'Stock',
        'Product',
        'Customer',
      ],
    }),

    // Отменить продажу
    cancelSale: builder.mutation({
      query: (id) => ({
        url: `/sales/${id}/cancel/`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, id) => [
        { type: 'Sale', id },
        'Sale',
        'Stock',
        'Product',
        'Customer',
        'Payment',
        'Cashbox',
        'FinanceTransaction',
        'SaleExpense',
        'Report',
      ],
    }),

    // Завершить продажу
    completeSale: builder.mutation({
      query: (id) => ({
        url: `/sales/${id}/complete/`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, id) => [
        { type: 'Sale', id },
        'Stock',
        'Product',
        'Customer',
      ],
    }),

    // Получить статистику продаж
    getSalesStats: builder.query({
      query: (params) => ({
        url: '/sales/stats/',
        params,
      }),
    }),

    getSaleInvoice: builder.query({
      query: (id) => `/sales/${id}/invoice/`,
    }),

    getMySaleDeliveries: builder.query({
      query: (params) => ({
        url: '/sales/my_deliveries/',
        params,
      }),
      providesTags: ['Sale'],
    }),

    getSalesWarehouseQueue: builder.query({
      query: (params) => ({
        url: '/sales/warehouse_queue/',
        params,
      }),
      providesTags: ['Sale'],
    }),

    unloadSale: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/sales/${id}/unload/`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Sale', id }, 'Sale', 'Stock', 'Product'],
    }),

    markSalePaid: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/sales/${id}/mark_paid/`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Sale', id }, 'Sale', 'Payment', 'FinanceTransaction'],
    }),

    getSalesPaymentReviewQueue: builder.query({
      query: (params) => ({
        url: '/sales/payment_review_queue/',
        params,
      }),
      providesTags: ['Sale'],
    }),

    approveSalePayment: builder.mutation({
      query: (id) => ({
        url: `/sales/${id}/approve_payment/`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, id) => [{ type: 'Sale', id }, 'Sale', 'Payment', 'FinanceTransaction', 'Customer'],
    }),

    rejectSalePayment: builder.mutation({
      query: ({ id, note }) => ({
        url: `/sales/${id}/reject_payment/`,
        method: 'POST',
        body: { note: note || '' },
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Sale', id }, 'Sale', 'Payment', 'FinanceTransaction'],
    }),

    startSaleDelivery: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/sales/${id}/start_delivery/`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Sale', id }, 'Sale'],
    }),

    markSaleDelivered: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/sales/${id}/mark_delivered/`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Sale', id }, 'Sale'],
    }),

    updateSaleDeliveryStatus: builder.mutation({
      query: ({ id, delivery_status, note }) => ({
        url: `/sales/${id}/update_delivery_status/`,
        method: 'POST',
        body: { delivery_status, note: note || '' },
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Sale', id }, 'Sale'],
    }),

    paySale: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/sales/${id}/pay/`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'Sale', id },
        'Sale',
        'Payment',
        'Cashbox',
        'FinanceTransaction',
        'Stock',
        'Product',
        'Customer',
        'Report',
      ],
    }),
  }),
});

export const {
  useGetSalesQuery,
  useGetSaleByIdQuery,
  useCreateSaleMutation,
  useUpdateSaleMutation,
  useDeleteSaleMutation,
  useSetSaleStatusMutation,
  useConfirmSaleMutation,
  useCancelSaleMutation,
  useCompleteSaleMutation,
  useGetSalesStatsQuery,
  useLazyGetSaleInvoiceQuery,
  useGetMySaleDeliveriesQuery,
  useGetSalesWarehouseQueueQuery,
  useUnloadSaleMutation,
  useMarkSalePaidMutation,
  useGetSalesPaymentReviewQueueQuery,
  useApproveSalePaymentMutation,
  useRejectSalePaymentMutation,
  useStartSaleDeliveryMutation,
  useMarkSaleDeliveredMutation,
  useUpdateSaleDeliveryStatusMutation,
  usePaySaleMutation,
} = saleApi;
