import { apiSlice } from './apiSlice';

export const supplierReturnApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getSupplierReturns: builder.query({
      query: (params) => ({
        url: '/supplier-returns/',
        params,
      }),
      providesTags: (result) =>
        result?.results
          ? [
              ...result.results.map(({ id }) => ({ type: 'SupplierReturn', id })),
              { type: 'SupplierReturn', id: 'LIST' },
            ]
          : [{ type: 'SupplierReturn', id: 'LIST' }],
    }),

    getSupplierReturnById: builder.query({
      query: (id) => `/supplier-returns/${id}/`,
      providesTags: (result, error, id) => [{ type: 'SupplierReturn', id }],
    }),

    createSupplierReturn: builder.mutation({
      query: (data) => ({
        url: '/supplier-returns/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: [
        'SupplierReturn',
        { type: 'SupplierReturn', id: 'LIST' },
        'Supplier',
        'Stock',
        'Report',
      ],
    }),

    updateSupplierReturn: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/supplier-returns/${id}/`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'SupplierReturn', id },
        { type: 'SupplierReturn', id: 'LIST' },
        'SupplierReturn',
      ],
    }),

    confirmSupplierReturn: builder.mutation({
      query: (id) => ({
        url: `/supplier-returns/${id}/confirm/`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, id) => [
        { type: 'SupplierReturn', id },
        { type: 'SupplierReturn', id: 'LIST' },
        'SupplierReturn',
        'Supplier',
        'Stock',
        'Report',
      ],
    }),

    cancelSupplierReturn: builder.mutation({
      query: (id) => ({
        url: `/supplier-returns/${id}/cancel/`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, id) => [
        { type: 'SupplierReturn', id },
        { type: 'SupplierReturn', id: 'LIST' },
        'SupplierReturn',
      ],
    }),
  }),
});

export const {
  useGetSupplierReturnsQuery,
  useGetSupplierReturnByIdQuery,
  useCreateSupplierReturnMutation,
  useUpdateSupplierReturnMutation,
  useConfirmSupplierReturnMutation,
  useCancelSupplierReturnMutation,
} = supplierReturnApi;
