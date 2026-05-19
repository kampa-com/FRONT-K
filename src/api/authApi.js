import { apiSlice } from './apiSlice';

export const authApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    // Регистрация пользователя
    register: builder.mutation({
      query: (userData) => ({
        url: '/auth/users/',
        method: 'POST',
        body: userData,
      }),
    }),

    // Получение JWT токена (логин)
    login: builder.mutation({
      query: (credentials) => ({
        url: '/auth/jwt/create/',
        method: 'POST',
        body: credentials,
      }),
    }),

    // Обновление access токена
    refreshToken: builder.mutation({
      query: (refreshToken) => ({
        url: '/auth/jwt/refresh/',
        method: 'POST',
        body: { refresh: refreshToken },
      }),
    }),

    // Проверка токена
    verifyToken: builder.mutation({
      query: (token) => ({
        url: '/auth/jwt/verify/',
        method: 'POST',
        body: { token },
      }),
    }),

    // Сброс пароля (запрос)
    resetPassword: builder.mutation({
      query: (email) => ({
        url: '/auth/users/reset_password/',
        method: 'POST',
        body: { email },
      }),
    }),

    // Подтверждение сброса пароля
    resetPasswordConfirm: builder.mutation({
      query: (data) => ({
        url: '/auth/users/reset_password_confirm/',
        method: 'POST',
        body: data,
      }),
    }),

    // Изменение пароля
    changePassword: builder.mutation({
      query: (data) => ({
        url: '/users/change_password/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['User'],
    }),

    // Активация аккаунта
    activateAccount: builder.mutation({
      query: (data) => ({
        url: '/auth/users/activation/',
        method: 'POST',
        body: data,
      }),
    }),
  }),
});

export const {
  useRegisterMutation,
  useLoginMutation,
  useRefreshTokenMutation,
  useVerifyTokenMutation,
  useResetPasswordMutation,
  useResetPasswordConfirmMutation,
  useChangePasswordMutation,
  useActivateAccountMutation,
} = authApi;
