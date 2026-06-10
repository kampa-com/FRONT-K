import { apiSlice } from './apiSlice';

export const supplierApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getSuppliers: builder.query({
      query: (params) => ({
        url: '/suppliers/',
        params,
      }),
      providesTags: (result) =>
        result?.results
          ? [
              ...result.results.map(({ id }) => ({ type: 'Supplier', id })),
              { type: 'Supplier', id: 'LIST' },
            ]
          : [{ type: 'Supplier', id: 'LIST' }],
    }),

    getSuppliersSelect: builder.query({
      query: (params) => ({
        url: '/suppliers/select/',
        params,
      }),
      providesTags: [{ type: 'Supplier', id: 'SELECT' }],
    }),

    getSupplierById: builder.query({
      query: (id) => `/suppliers/${id}/`,
      providesTags: (result, error, id) => [{ type: 'Supplier', id }],
    }),

    createSupplier: builder.mutation({
      query: (data) => ({
        url: '/suppliers/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: [{ type: 'Supplier', id: 'LIST' }],
    }),

    updateSupplier: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/suppliers/${id}/`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'Supplier', id },
        { type: 'Supplier', id: 'LIST' },
      ],
    }),

    deleteSupplier: builder.mutation({
      query: (id) => ({
        url: `/suppliers/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: [{ type: 'Supplier', id: 'LIST' }],
    }),

    getSupplierPurchases: builder.query({
      query: (id) => `/suppliers/${id}/purchases/`,
      providesTags: (result, error, id) => [{ type: 'Supplier', id }],
    }),

    getSupplierDebtHistory: builder.query({
      query: ({ id, ...params }) => ({
        url: `/suppliers/${id}/debt_history/`,
        params,
      }),
      providesTags: (result, error, { id }) => [{ type: 'Supplier', id }],
    }),
  }),
});

export const {
  useGetSuppliersQuery,
  useGetSuppliersSelectQuery,
  useGetSupplierByIdQuery,
  useLazyGetSupplierByIdQuery,
  useCreateSupplierMutation,
  useUpdateSupplierMutation,
  useDeleteSupplierMutation,
  useGetSupplierPurchasesQuery,
  useGetSupplierDebtHistoryQuery,
} = supplierApi;
