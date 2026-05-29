import { apiSlice } from './apiSlice';

export const warehouseApi = apiSlice.injectEndpoints({
  overrideExisting: true,
  endpoints: (builder) => ({
    // ===== Склады =====

    // Получить список складов
    getWarehouses: builder.query({
      query: (params) => ({
        url: '/warehouses/',
        params,
      }),
      providesTags: (result) =>
        result?.results
          ? [
              ...result.results.map(({ id }) => ({ type: 'Warehouse', id })),
              { type: 'Warehouse', id: 'LIST' },
            ]
          : [{ type: 'Warehouse', id: 'LIST' }],
    }),

    // Получить склад по ID
    getWarehouseById: builder.query({
      query: (id) => `/warehouses/${id}/`,
      providesTags: (result, error, id) => [{ type: 'Warehouse', id }],
    }),

    // Создать склад
    createWarehouse: builder.mutation({
      query: (data) => ({
        url: '/warehouses/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: [{ type: 'Warehouse', id: 'LIST' }],
    }),

    // Обновить склад
    updateWarehouse: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/warehouses/${id}/`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'Warehouse', id },
        { type: 'Warehouse', id: 'LIST' },
      ],
    }),

    // Удалить склад
    deleteWarehouse: builder.mutation({
      query: (id) => ({
        url: `/warehouses/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: [{ type: 'Warehouse', id: 'LIST' }],
    }),

    // ===== Остатки =====

    // Получить остатки на складах
    getStocks: builder.query({
      query: (params) => ({
        url: '/stocks/',
        params,
      }),
      providesTags: ['Stock'],
    }),

    // Получить остатки для конкретного товара
    getProductStocks: builder.query({
      query: ({ productId, ...params }) => ({
        url: `/stocks/`,
        params: { product: productId, ...params },
      }),
      providesTags: ['Stock'],
    }),

    // Получить остатки на конкретном складе
    getWarehouseStocks: builder.query({
      query: ({ warehouseId, ...params }) => ({
        url: `/stocks/`,
        params: { warehouse: warehouseId, ...params },
      }),
      providesTags: ['Stock'],
    }),

    // Получить остаток по ID
    getStockById: builder.query({
      query: (id) => `/stocks/${id}/`,
      providesTags: (result, error, id) => [{ type: 'Stock', id }],
    }),

    // Обновить остаток (обычно используется для корректировки)
    updateStock: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/stocks/${id}/`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: ['Stock'],
    }),

    // Корректировка остатков
    adjustStock: builder.mutation({
      query: (data) => ({
        url: '/stocks/adjust/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Stock'],
    }),

    // Перемещение между складами
    transferStock: builder.mutation({
      query: (data) => ({
        url: '/stocks/transfer/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Stock'],
    }),
  }),
});

export const {
  // Склады
  useGetWarehousesQuery,
  useGetWarehouseByIdQuery,
  useCreateWarehouseMutation,
  useUpdateWarehouseMutation,
  useDeleteWarehouseMutation,

  // Остатки
  useGetStocksQuery,
  useGetProductStocksQuery,
  useGetWarehouseStocksQuery,
  useGetStockByIdQuery,
  useUpdateStockMutation,
  useAdjustStockMutation,
  useTransferStockMutation,
} = warehouseApi;
