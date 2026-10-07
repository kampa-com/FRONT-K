import { apiSlice } from './apiSlice';

export const purchaseApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    // Получить список закупок
    getPurchases: builder.query({
      query: (params) => ({
        url: '/purchases/',
        params,
      }),
      providesTags: ['Purchase'],
    }),

    // Получить закупку по ID
    getPurchaseById: builder.query({
      query: (id) => `/purchases/${id}/`,
      providesTags: (result, error, id) => [{ type: 'Purchase', id }],
    }),

    // Создать закупку
    createPurchase: builder.mutation({
      query: (data) => ({
        url: '/purchases/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Purchase', 'Stock', 'Product', 'Supplier'],
    }),

    // Обновить закупку
    updatePurchase: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/purchases/${id}/`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'Purchase', id },
        'Purchase',
        'Stock',
        'Product',
        'Supplier',
      ],
    }),

    // Удалить закупку
    deletePurchase: builder.mutation({
      query: (id) => ({
        url: `/purchases/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Purchase', 'Stock', 'Product', 'Supplier'],
    }),

    setPurchaseStatus: builder.mutation({
      query: ({ id, status }) => ({
        url: `/purchases/${id}/set_status/`,
        method: 'POST',
        body: { status },
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'Purchase', id },
        'Purchase',
        'Stock',
        'Product',
        'Supplier',
        'SupplierReturn',
      ],
    }),

    // Подтвердить закупку
    confirmPurchase: builder.mutation({
      query: (id) => ({
        url: `/purchases/${id}/confirm/`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, id) => [
        { type: 'Purchase', id },
        'Stock',
        'Product',
        'Supplier',
      ],
    }),

    assignPurchaseDriver: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/purchases/${id}/assign_driver/`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Purchase', id }, 'Purchase'],
    }),

    getMyPurchaseDeliveries: builder.query({
      query: (params) => ({
        url: '/purchases/my_deliveries/',
        params,
      }),
      providesTags: ['Purchase'],
    }),

    startPurchaseDelivery: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/purchases/${id}/start_delivery/`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Purchase', id }, 'Purchase'],
    }),

    arrivePurchaseDelivery: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/purchases/${id}/arrive/`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Purchase', id }, 'Purchase'],
    }),

    receivePurchase: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/purchases/${id}/receive/`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'Purchase', id },
        'Purchase',
        'Stock',
        'Product',
        'SupplierReturn',
        { type: 'SupplierReturn', id: 'LIST' },
      ],
    }),

    getPurchasesReadyForReceiving: builder.query({
      query: (params) => ({
        url: '/purchases/ready_for_receiving/',
        params,
      }),
      providesTags: ['Purchase'],
    }),

    getWarehouseWorkerDashboard: builder.query({
      query: () => '/warehouse-worker/dashboard/',
      providesTags: ['Purchase', 'Stock'],
    }),

    getWarehouseWorkerReceipts: builder.query({
      query: (params) => ({
        url: '/warehouse-worker/receipts/',
        params,
      }),
      providesTags: ['Purchase', 'Stock'],
    }),

    // Отменить закупку
    cancelPurchase: builder.mutation({
      query: (id) => ({
        url: `/purchases/${id}/cancel/`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, id) => [
        { type: 'Purchase', id },
        'Stock',
        'Product',
        'Supplier',
      ],
    }),

    // Завершить закупку
    completePurchase: builder.mutation({
      query: (id) => ({
        url: `/purchases/${id}/complete/`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, id) => [
        { type: 'Purchase', id },
        'Stock',
        'Product',
        'Supplier',
      ],
    }),

    // Получить статистику закупок
    getPurchasesStats: builder.query({
      query: (params) => ({
        url: '/purchases/stats/',
        params,
      }),
    }),

    getPurchaseInvoice: builder.query({
      query: (id) => `/purchases/${id}/invoice/`,
    }),
  }),
});

export const {
  useGetPurchasesQuery,
  useGetPurchaseByIdQuery,
  useCreatePurchaseMutation,
  useUpdatePurchaseMutation,
  useDeletePurchaseMutation,
  useSetPurchaseStatusMutation,
  useConfirmPurchaseMutation,
  useAssignPurchaseDriverMutation,
  useGetMyPurchaseDeliveriesQuery,
  useStartPurchaseDeliveryMutation,
  useArrivePurchaseDeliveryMutation,
  useReceivePurchaseMutation,
  useGetPurchasesReadyForReceivingQuery,
  useGetWarehouseWorkerDashboardQuery,
  useGetWarehouseWorkerReceiptsQuery,
  useCancelPurchaseMutation,
  useCompletePurchaseMutation,
  useGetPurchasesStatsQuery,
  useLazyGetPurchaseInvoiceQuery,
} = purchaseApi;
