import { apiSlice } from './apiSlice';

export const saleReturnApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getSaleReturns: builder.query({
      query: (params) => ({
        url: '/sale-returns/',
        params,
      }),
      providesTags: (result) =>
        result?.results
          ? [
              ...result.results.map(({ id }) => ({ type: 'SaleReturn', id })),
              { type: 'SaleReturn', id: 'LIST' },
            ]
          : [{ type: 'SaleReturn', id: 'LIST' }],
    }),

    getSaleReturnById: builder.query({
      query: (id) => `/sale-returns/${id}/`,
      providesTags: (result, error, id) => [{ type: 'SaleReturn', id }],
    }),

    createSaleReturn: builder.mutation({
      query: (data) => ({
        url: '/sale-returns/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: [
        'SaleReturn',
        { type: 'SaleReturn', id: 'LIST' },
        'Sale',
        'Stock',
        'Customer',
        'Supplier',
      ],
    }),

    updateSaleReturn: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/sale-returns/${id}/`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'SaleReturn', id },
        { type: 'SaleReturn', id: 'LIST' },
        'SaleReturn',
      ],
    }),

    confirmSaleReturn: builder.mutation({
      query: (id) => ({
        url: `/sale-returns/${id}/confirm/`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, id) => [
        { type: 'SaleReturn', id },
        { type: 'SaleReturn', id: 'LIST' },
        'SaleReturn',
        'Stock',
        'Customer',
        'Supplier',
      ],
    }),

    cancelSaleReturn: builder.mutation({
      query: (id) => ({
        url: `/sale-returns/${id}/cancel/`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, id) => [
        { type: 'SaleReturn', id },
        { type: 'SaleReturn', id: 'LIST' },
        'SaleReturn',
      ],
    }),
  }),
});

export const {
  useGetSaleReturnsQuery,
  useGetSaleReturnByIdQuery,
  useCreateSaleReturnMutation,
  useUpdateSaleReturnMutation,
  useConfirmSaleReturnMutation,
  useCancelSaleReturnMutation,
} = saleReturnApi;
