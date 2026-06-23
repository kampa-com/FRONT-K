import { apiSlice } from './apiSlice';

export const userApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    // Получить текущего пользователя
    getCurrentUser: builder.query({
      query: () => '/users/me/',
      providesTags: ['User'],
    }),

    // Получить список всех пользователей
    getUsers: builder.query({
      query: (params) => ({
        url: '/users/',
        params,
      }),
      providesTags: ['User'],
    }),

    getMyCustomers: builder.query({
      query: (params) => ({
        url: '/users/my_customers/',
        params,
      }),
      providesTags: ['Customer'],
    }),

    getMySales: builder.query({
      query: (params) => ({
        url: '/users/my_sales/',
        params,
      }),
      providesTags: ['Sale'],
    }),

    getMyDebts: builder.query({
      query: (params) => ({
        url: '/users/my_debts/',
        params,
      }),
      providesTags: ['Customer'],
    }),

    getMyReturns: builder.query({
      query: (params) => ({
        url: '/users/my_returns/',
        params,
      }),
      providesTags: ['SaleReturn'],
    }),

    // Получить пользователя по ID
    getUserById: builder.query({
      query: (id) => `/users/${id}/`,
      providesTags: (result, error, id) => [{ type: 'User', id }],
    }),

    // Обновить профиль текущего пользователя
    updateProfile: builder.mutation({
      query: (data) => ({
        url: '/users/update_profile/',
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: ['User'],
    }),

    // Создать пользователя (для админов)
    createUser: builder.mutation({
      query: (newUser) => ({
        url: '/users/',
        method: 'POST',
        body: newUser,
      }),
      invalidatesTags: ['User'],
    }),

    // Обновить пользователя (для админов)
    updateUser: builder.mutation({
      query: ({ id, ...patch }) => ({
        url: `/users/${id}/`,
        method: 'PUT',
        body: patch,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'User', id }],
    }),

    // Частично обновить пользователя
    partialUpdateUser: builder.mutation({
      query: ({ id, ...patch }) => ({
        url: `/users/${id}/`,
        method: 'PATCH',
        body: patch,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'User', id }],
    }),

    // Удалить пользователя
    deleteUser: builder.mutation({
      query: (id) => ({
        url: `/users/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['User'],
    }),

    // Установить активность пользователя
    setUserActive: builder.mutation({
      query: ({ id, is_active }) => ({
        url: `/users/${id}/set_active/`,
        method: 'POST',
        body: { is_active },
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'User', id }],
    }),

    setUserPassword: builder.mutation({
      query: ({ id, new_password, new_password_confirm }) => ({
        url: `/users/${id}/set_password/`,
        method: 'POST',
        body: { new_password, new_password_confirm },
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'User', id }],
    }),
  }),
});

export const {
  useGetCurrentUserQuery,
  useLazyGetCurrentUserQuery,
  useGetUsersQuery,
  useGetMyCustomersQuery,
  useGetMySalesQuery,
  useGetMyDebtsQuery,
  useGetMyReturnsQuery,
  useGetUserByIdQuery,
  useUpdateProfileMutation,
  useCreateUserMutation,
  useUpdateUserMutation,
  usePartialUpdateUserMutation,
  useDeleteUserMutation,
  useSetUserActiveMutation,
  useSetUserPasswordMutation,
} = userApi;
