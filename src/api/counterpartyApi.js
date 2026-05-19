import { apiSlice } from './apiSlice';

export const counterpartyApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    // Получить список контрагентов
    getCounterparties: builder.query({
      query: (params) => ({
        url: '/counterparties/',
        params,
      }),
      providesTags: ['Counterparty'],
    }),

    // Получить контрагента по ID
    getCounterpartyById: builder.query({
      query: (id) => `/counterparties/${id}/`,
      providesTags: (result, error, id) => [{ type: 'Counterparty', id }],
    }),

    // Создать контрагента
    createCounterparty: builder.mutation({
      query: (data) => ({
        url: '/counterparties/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Counterparty'],
    }),

    // Обновить контрагента
    updateCounterparty: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/counterparties/${id}/`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Counterparty', id }],
    }),

    // Частично обновить контрагента
    partialUpdateCounterparty: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/counterparties/${id}/`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Counterparty', id }],
    }),

    // Удалить контрагента
    deleteCounterparty: builder.mutation({
      query: (id) => ({
        url: `/counterparties/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Counterparty'],
    }),

    // Получить баланс контрагента
    getCounterpartyBalance: builder.query({
      query: (id) => `/counterparties/${id}/balance/`,
      providesTags: (result, error, id) => [{ type: 'Counterparty', id }],
    }),

    // Получить историю операций с контрагентом
    getCounterpartyHistory: builder.query({
      query: ({ id, ...params }) => ({
        url: `/counterparties/${id}/history/`,
        params,
      }),
      providesTags: (result, error, { id }) => [{ type: 'Counterparty', id }],
    }),
  }),
});

export const {
  useGetCounterpartiesQuery,
  useGetCounterpartyByIdQuery,
  useCreateCounterpartyMutation,
  useUpdateCounterpartyMutation,
  usePartialUpdateCounterpartyMutation,
  useDeleteCounterpartyMutation,
  useGetCounterpartyBalanceQuery,
  useGetCounterpartyHistoryQuery,
} = counterpartyApi;
