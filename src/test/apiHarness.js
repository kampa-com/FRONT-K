import { File as NativeFile } from 'node:buffer';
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

// jsdom подменяет FormData и File своими, а Request/fetch остаются нодовскими (undici):
// multipart-тело из jsdom-FormData превращается там в строку «[object FormData]».
// Нативный FormData достаём из ответа — другого способа добраться до класса нет.
const NativeFormData = (
  await new Response('a=1', {
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
  }).formData()
).constructor;

// Файл для тестов загрузки: нативный, чтобы нативный FormData принял его как файл.
export const makeFile = (content, name) => new NativeFile([content], name);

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

// Разбираем сами: request.formData() в Node 26 под jsdom падает на полях-файлах —
// undici сверяет их с File, который jsdom подменил своим.
const parseMultipart = (text) =>
  Object.fromEntries(
    [...text.matchAll(/name="([^"]*)"(?:; filename="([^"]*)")?[^]*?\r\n\r\n([^]*?)\r\n--/g)].map(
      ([, name, filename, value]) => [name, filename === undefined ? value : `[file:${filename}]`]
    )
  );

// Подменяет fetch и записывает все исходящие запросы в разобранном виде.
export const mockFetch = (responder = () => jsonResponse({ results: [] })) => {
  const calls = [];
  const fetchMock = vi.fn(async (input, init) => {
    const request = input instanceof Request ? input : new Request(input, init);
    const contentType = request.headers.get('content-type') || '';
    let body = null;

    if (contentType.includes('multipart/form-data')) {
      // Файлы в тесте сводим к имени: сравнивать бинарное тело смысла нет.
      body = parseMultipart(await request.clone().text());
    } else {
      const text = await request.clone().text();
      body = text ? JSON.parse(text) : null;
    }

    calls.push({
      method: request.method,
      url: new URL(request.url),
      pathname: new URL(request.url).pathname,
      query: Object.fromEntries(new URL(request.url).searchParams.entries()),
      headers: Object.fromEntries(request.headers.entries()),
      body,
      raw: request,
    });

    return responder(request, calls.length);
  });

  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('FormData', NativeFormData);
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
