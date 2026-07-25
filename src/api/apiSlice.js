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

const baseQueryWithReauth = async (args, api, extraOptions) => {
  let result = await baseQuery(args, api, extraOptions);

  if (result?.error?.status === 401 && !isAuthRequest(args)) {
    const refreshToken = api.getState().auth.refreshToken;

    if (!refreshToken) {
      logoutAndRedirect(api);
      return result;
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

    if (!refreshResult?.data?.access) {
      logoutAndRedirect(api);
      return result;
    }

    api.dispatch(
      setCredentials({
        user: api.getState().auth.user,
        accessToken: refreshResult.data.access,
        refreshToken,
      })
    );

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
