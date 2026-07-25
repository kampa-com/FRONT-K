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

    // Обновить заметки техподдержки по компании
    updateSupportNotes: builder.mutation({
      query: ({ id, support_notes }) => ({
        url: `/tenants/${id}/update_support_notes/`,
        method: 'POST',
        body: { support_notes },
      }),
      invalidatesTags: ['Tenant'],
    }),

    // Список всех пользователей конкретной компании
    getTenantUsers: builder.query({
      query: (tenantId) => `/tenants/${tenantId}/users/`,
      providesTags: (result, error, tenantId) => [{ type: 'Tenant', id: `USERS_${tenantId}` }],
    }),

    // Сбросить / Установить новый пароль пользователю компании
    resetTenantUserPassword: builder.mutation({
      query: ({ tenantId, userId, newPassword }) => ({
        url: `/tenants/${tenantId}/reset_user_password/`,
        method: 'POST',
        body: {
          user_id: userId,
          new_password: newPassword,
        },
      }),
      invalidatesTags: (result, error, { tenantId }) => [{ type: 'Tenant', id: `USERS_${tenantId}` }],
    }),

    // Служебный вход под аккаунтом клиента (Impersonation Token)
    impersonateTenantUser: builder.mutation({
      query: ({ tenantId, userId }) => ({
        url: `/tenants/${tenantId}/impersonate/`,
        method: 'POST',
        body: {
          user_id: userId,
        },
      }),
    }),

    // Детальная аналитика компании
    getTenantAnalytics: builder.query({
      query: (tenantId) => `/tenants/${tenantId}/analytics/`,
      providesTags: (result, error, tenantId) => [{ type: 'Tenant', id: `ANALYTICS_${tenantId}` }],
    }),
  }),
});

export const {
  useGetTenantsQuery,
  useGetTenantsSummaryQuery,
  useCreateTenantMutation,
  useBlockTenantMutation,
  useUnblockTenantMutation,
  useUpdateSupportNotesMutation,
  useGetTenantUsersQuery,
  useResetTenantUserPasswordMutation,
  useImpersonateTenantUserMutation,
  useGetTenantAnalyticsQuery,
} = tenantApi;

