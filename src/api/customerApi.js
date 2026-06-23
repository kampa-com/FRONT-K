import { apiSlice } from './apiSlice';

export const customerApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getCustomers: builder.query({
      query: (params) => ({
        url: '/customers/',
        params,
      }),
      providesTags: (result) =>
        result?.results
          ? [
              ...result.results.map(({ id }) => ({ type: 'Customer', id })),
              { type: 'Customer', id: 'LIST' },
            ]
          : [{ type: 'Customer', id: 'LIST' }],
    }),

    getCustomersSelect: builder.query({
      query: (params) => ({
        url: '/customers/select/',
        params,
      }),
      providesTags: [{ type: 'Customer', id: 'SELECT' }],
    }),

    getCustomerById: builder.query({
      query: (id) => `/customers/${id}/`,
      providesTags: (result, error, id) => [{ type: 'Customer', id }],
    }),

    createCustomer: builder.mutation({
      query: (data) => ({
        url: '/customers/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Customer', { type: 'Customer', id: 'LIST' }, { type: 'Customer', id: 'SELECT' }],
    }),

    updateCustomer: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/customers/${id}/`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        'Customer',
        { type: 'Customer', id },
        { type: 'Customer', id: 'LIST' },
        { type: 'Customer', id: 'SELECT' },
      ],
    }),

    deleteCustomer: builder.mutation({
      query: (id) => ({
        url: `/customers/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Customer', { type: 'Customer', id: 'LIST' }, { type: 'Customer', id: 'SELECT' }],
    }),

    getCustomerSales: builder.query({
      query: (id) => `/customers/${id}/sales/`,
      providesTags: (result, error, id) => [{ type: 'Customer', id }],
    }),

    getCustomerDebtHistory: builder.query({
      query: ({ id, ...params }) => ({
        url: `/customers/${id}/debt_history/`,
        params,
      }),
      providesTags: (result, error, { id }) => [{ type: 'Customer', id }],
    }),

    addCustomerManualDebt: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/customers/${id}/add_manual_debt/`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'Customer', id },
        { type: 'Customer', id: 'LIST' },
        'Report',
      ],
    }),

    settleCustomerManualDebt: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/customers/${id}/settle_manual_debt/`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'Customer', id },
        { type: 'Customer', id: 'LIST' },
        'Report',
      ],
    }),
  }),
});

export const {
  useGetCustomersQuery,
  useGetCustomersSelectQuery,
  useGetCustomerByIdQuery,
  useLazyGetCustomerByIdQuery,
  useCreateCustomerMutation,
  useUpdateCustomerMutation,
  useDeleteCustomerMutation,
  useGetCustomerSalesQuery,
  useGetCustomerDebtHistoryQuery,
  useAddCustomerManualDebtMutation,
  useSettleCustomerManualDebtMutation,
} = customerApi;
