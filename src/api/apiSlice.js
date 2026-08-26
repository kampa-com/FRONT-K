import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { setCredentials, logout } from '@store/slices/authSlice';

const baseQuery = fetchBaseQuery({
  baseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1',
  // baseUrl: import.meta.env.VITE_API_BASE_URL || 'https://kampaoptom.kg/api/v1',
  prepareHeaders: (headers, { getState }) => {
    const token = getState().auth.accessToken;

    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    headers.set('Content-Type', 'application/json');
    return headers;
  },
});

const getUrl = (args) => (typeof args === 'string' ? args : args?.url || '');
const isAuthRequest = (args) => getUrl(args).startsWith('/auth/');

const redirectToLogin = () => {
  if (typeof window === 'undefined' || window.location.pathname === '/login') {
    return;
  }

  const from = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  window.location.replace(`/login?from=${encodeURIComponent(from)}`);
};

const logoutAndRedirect = (api) => {
  api.dispatch(logout());
  redirectToLogin();
};

// Одно обновление токена на всех. Каждый параллельный 401 запускал свой запрос
// к /auth/jwt/refresh/, а бэкенд с BLACKLIST_AFTER_ROTATION гасит старый refresh
// после первого использования — второй и третий получали 401 и выкидывали
// пользователя на логин посреди работы, теряя несохранённую форму.
let refreshPromise = null;

const requestNewAccessToken = (api, extraOptions) => {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    const refreshToken = api.getState().auth.refreshToken;

    if (!refreshToken) {
      return null;
    }

    const refreshResult = await baseQuery(
      {
        url: '/auth/jwt/refresh/',
        method: 'POST',
        body: { refresh: refreshToken },
      },
      api,
      extraOptions
    );

    const accessToken = refreshResult?.data?.access;

    if (!accessToken) {
      return null;
    }

    api.dispatch(
      setCredentials({
        user: api.getState().auth.user,
        accessToken,
        // Бэкенд может ротировать refresh — сохраняем новый, иначе следующее
        // обновление пойдёт с уже погашенным токеном.
        refreshToken: refreshResult.data.refresh || refreshToken,
      })
    );

    return accessToken;
  })();

  refreshPromise.finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
};

const baseQueryWithReauth = async (args, api, extraOptions) => {
  let result = await baseQuery(args, api, extraOptions);

  if (result?.error?.status === 401 && !isAuthRequest(args)) {
    const accessToken = await requestNewAccessToken(api, extraOptions);

    if (!accessToken) {
      logoutAndRedirect(api);
      return result;
    }

    result = await baseQuery(args, api, extraOptions);

    if (result?.error?.status === 401) {
      logoutAndRedirect(api);
    }
  }

  return result;
};

export const apiSlice = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    'User',
    'Company',
    'CompanyMember',
    // Компании-клиенты в панели владельца сервиса
    'Tenant',
    'SystemError',
    'Category',
    'Product',
    'Warehouse',
    'Stock',
    'Counterparty',
    'Customer',
    'Supplier',
    'Sale',
    'SaleReturn',
    'SupplierReturn',
    'Purchase',
    'Payment',
    'Cashbox',
    'FinanceTransaction',
    'Expense',
    'SaleExpense',
    'EmployeeSalary',
    'Report',
    'CashShift',
    'CashOperation',
  ],
  endpoints: () => ({}),
});
