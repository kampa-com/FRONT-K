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
      query: (arg) => {
        if (typeof arg === 'object' && arg !== null) {
          const { id, ...params } = arg;
          return {
            url: `/stocks/${id}/`,
            params,
          };
        }

        return `/stocks/${arg}/`;
      },
      providesTags: (result, error, arg) => [
        { type: 'Stock', id: typeof arg === 'object' && arg !== null ? arg.id : arg },
      ],
    }),

    // Обновить остаток (обычно используется для корректировки)
    updateStock: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/stocks/${id}/`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: ['Stock', 'Product'],
    }),

    // Корректировка остатков
    adjustStock: builder.mutation({
      query: (data) => ({
        url: '/stocks/adjust/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Stock', 'Product'],
    }),

    // Списание/приход остатка по отсканированному штрих-коду
    scanStock: builder.mutation({
      query: (data) => ({
        url: '/stocks/scan/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Stock', 'Product'],
    }),

    // Перемещение между складами
    transferStock: builder.mutation({
      query: (data) => ({
        url: '/stocks/transfer/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Stock', 'Product'],
    }),

    getStockMovements: builder.query({
      query: (params) => ({
        url: '/stock-movements/',
        params,
      }),
      providesTags: ['Stock'],
    }),

    getWarehouseStockMovements: builder.query({
      query: ({ warehouseId, ...params }) => ({
        url: `/warehouses/${warehouseId}/movements/`,
        params,
      }),
      providesTags: ['Stock'],
    }),

    getStockMovementById: builder.query({
      query: ({ id, ...params }) => ({
        url: `/stock-movements/${id}/`,
        params,
      }),
      providesTags: (result, error, { id }) => [{ type: 'Stock', id }],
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
  useScanStockMutation,
  useTransferStockMutation,
  useGetStockMovementsQuery,
  useGetWarehouseStockMovementsQuery,
  useGetStockMovementByIdQuery,
} = warehouseApi;
