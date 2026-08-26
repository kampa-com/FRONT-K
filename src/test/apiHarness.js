import { configureStore } from '@reduxjs/toolkit';
import { expect, it, vi } from 'vitest';
import { apiSlice } from '@api/apiSlice';
import rootReducer from '@store/rootReducer';

// Подключаем все модули эндпоинтов — они инжектятся в общий apiSlice.
import '@api/authApi';
import '@api/companyApi';
import '@api/counterpartyApi';
import '@api/customerApi';
import '@api/financeApi';
import '@api/productApi';
import '@api/purchaseApi';
import '@api/reportApi';
import '@api/saleApi';
import '@api/saleReturnApi';
import '@api/supplierApi';
import '@api/supplierReturnApi';
import '@api/systemErrorApi';
import '@api/tenantApi';
import '@api/userApi';
import '@api/warehouseApi';

export const API_BASE = 'http://api.test';

// Тот же rootReducer, что и в приложении: сброс кэша при смене пользователя
// должен проверяться на реальном поведении стора, а не на его копии.
export const createTestStore = (preloadedState) =>
  configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(apiSlice.middleware),
    preloadedState,
  });

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

// Подменяет fetch и записывает все исходящие запросы в разобранном виде.
export const mockFetch = (responder = () => jsonResponse({ results: [] })) => {
  const calls = [];
  const fetchMock = vi.fn(async (input, init) => {
    const request = input instanceof Request ? input : new Request(input, init);
    const body = await request.clone().text();

    calls.push({
      method: request.method,
      url: new URL(request.url),
      pathname: new URL(request.url).pathname,
      query: Object.fromEntries(new URL(request.url).searchParams.entries()),
      headers: Object.fromEntries(request.headers.entries()),
      body: body ? JSON.parse(body) : null,
      raw: request,
    });

    return responder(request, calls.length);
  });

  vi.stubGlobal('fetch', fetchMock);
  return { calls, fetchMock };
};

export const jsonOk = jsonResponse;

// Один вызов эндпоинта на изолированном сторе → разобранный HTTP-запрос.
export const captureRequest = async (endpointName, arg, { auth } = {}) => {
  const endpoint = apiSlice.endpoints[endpointName];

  if (!endpoint) {
    throw new Error(`Эндпоинт "${endpointName}" не зарегистрирован в apiSlice`);
  }

  const { calls } = mockFetch();
  const store = createTestStore(
    auth
      ? { auth: { user: null, accessToken: auth, refreshToken: 'refresh', isAuthenticated: true } }
      : undefined
  );

  await store.dispatch(endpoint.initiate(arg));

  if (calls.length === 0) {
    throw new Error(`Эндпоинт "${endpointName}" не отправил HTTP-запрос`);
  }

  return calls[0];
};

// Табличный прогон описаний эндпоинтов одного модуля.
// case: { name, arg, method?, path, query?, body? }
export const runEndpointCases = (cases) => {
  cases.forEach((testCase) => {
    const method = testCase.method || 'GET';

    it(`${testCase.name} → ${method} ${testCase.path}`, async () => {
      const call = await captureRequest(testCase.name, testCase.arg);

      expect(call.method).toBe(method);
      expect(call.pathname).toBe(testCase.path);
      expect(call.query).toEqual(testCase.query || {});
      expect(call.body).toEqual(testCase.body ?? null);
    });
  });
};

export const endpointNames = (cases) => cases.map((testCase) => testCase.name);
