import { apiSlice } from './apiSlice';

/**
 * Панель владельца сервиса: компании-клиенты, которые платят за KAMPA.
 * Доступна только роли super_admin — бэкенд остальным отвечает 403.
 */
export const tenantApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    // Список компаний-клиентов со сводкой активности
    getTenants: builder.query({
      query: (params) => ({
        url: '/tenants/',
        params,
      }),
      providesTags: ['Tenant'],
    }),

    // Сводка для шапки: сколько всего, активных, заблокированных
    getTenantsSummary: builder.query({
      query: () => '/tenants/summary/',
      providesTags: ['Tenant'],
    }),

    // Завести компанию вместе с её владельцем (саморегистрации нет)
    // { name, legal_name?, inn?, address?, phone?, email?,
    //   owner_email, owner_first_name, owner_last_name?, owner_phone?, owner_password }
    createTenant: builder.mutation({
      query: (data) => ({
        url: '/tenants/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Tenant'],
    }),

    // Отключить доступ компании
    blockTenant: builder.mutation({
      query: (id) => ({
        url: `/tenants/${id}/block/`,
        method: 'POST',
      }),
      invalidatesTags: ['Tenant'],
    }),

    // Вернуть компании доступ
    unblockTenant: builder.mutation({
      query: (id) => ({
        url: `/tenants/${id}/unblock/`,
        method: 'POST',
      }),
      invalidatesTags: ['Tenant'],
    }),
  }),
});

export const {
  useGetTenantsQuery,
  useGetTenantsSummaryQuery,
  useCreateTenantMutation,
  useBlockTenantMutation,
  useUnblockTenantMutation,
} = tenantApi;
