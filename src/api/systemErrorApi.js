import { apiSlice } from './apiSlice';

/**
 * Мониторинг и центр отслеживания ошибок (SystemErrorLog)
 * Фиксирует все неотловленные 500-ошибки и сбои API. Доступно роли super_admin.
 */
export const systemErrorApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    // Сводка ошибок для дашборда ({ total_errors, unresolved_errors, critical_unresolved })
    getSystemErrorStats: builder.query({
      query: () => '/system-errors/stats/',
      providesTags: ['SystemError'],
    }),

    // Список всех ошибок в системе с фильтрацией и пагинацией
    getSystemErrors: builder.query({
      query: (params) => ({
        url: '/system-errors/',
        params,
      }),
      providesTags: ['SystemError'],
    }),

    // Пометить ошибку как "Решено"
    resolveSystemError: builder.mutation({
      query: ({ id, resolution_note }) => ({
        url: `/system-errors/${id}/resolve/`,
        method: 'POST',
        body: {
          resolution_note,
        },
      }),
      invalidatesTags: ['SystemError'],
    }),
  }),
});

export const {
  useGetSystemErrorStatsQuery,
  useGetSystemErrorsQuery,
  useResolveSystemErrorMutation,
} = systemErrorApi;
