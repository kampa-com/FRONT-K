/**
 * Регрессии на закрытые дефекты: смена пользователя, обновление токена,
 * атомарность чека и деньги в кассе.
 */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { createTestStore, jsonOk, mockFetch } from './apiHarness';
import { renderWithProviders } from './renderWithProviders';
import { logout, setCredentials } from '@store/slices/authSlice';
import { apiSlice } from '@api/apiSlice';
import { useGetProductsQuery } from '@api/productApi';
import CashierDeskPage from '@pages/cashier/CashierDeskPage';
import SettingsPage from '@pages/settings/SettingsPage';
import { formatCurrency, formatDate, truncateText } from '@utils/formatters';

const SHIFT = { id: 5, cashbox: 3, company: 7, status: 'open' };
const PRODUCT = { id: 11, name: 'Вода', selling_price: '10.10', total_stock: 100 };

const authState = (user) => ({
  auth: { user, accessToken: 'access-1', refreshToken: 'refresh-1', isAuthenticated: true },
});

const scanProduct = async () => {
  const input = await screen.findByLabelText('Скан или название товара');
  fireEvent.change(input, { target: { value: '4600000000017' } });
  fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });
  await screen.findByText('Вода');
};

describe('Смена пользователя обнуляет кэш RTK Query', () => {
  it('logout выбрасывает из стора данные предыдущего пользователя', async () => {
    mockFetch(() => jsonOk({ results: [{ id: 7, name: 'Секретный товар компании А' }] }));
    const store = createTestStore(authState({ id: 1, role: 'company_admin' }));

    await store.dispatch(apiSlice.endpoints.getProducts.initiate({ page: 1 }));
    expect(JSON.stringify(store.getState().api)).toContain('Секретный товар компании А');

    store.dispatch(logout());

    expect(JSON.stringify(store.getState().api)).not.toContain('Секретный товар компании А');
  });

  it('вход под другим пользователем не оставляет кэш прежнего', async () => {
    mockFetch(() => jsonOk({ results: [{ id: 7, name: 'Секретный товар компании А' }] }));
    const store = createTestStore(authState({ id: 1, role: 'company_admin' }));

    await store.dispatch(apiSlice.endpoints.getProducts.initiate({ page: 1 }));

    store.dispatch(
      setCredentials({ user: { id: 2, role: 'cashier' }, accessToken: 'a2', refreshToken: 'r2' })
    );

    expect(JSON.stringify(store.getState().api)).not.toContain('Секретный товар компании А');
  });

  it('обновление токена того же пользователя кэш не трогает', async () => {
    mockFetch(() => jsonOk({ results: [{ id: 7, name: 'Секретный товар компании А' }] }));
    const user = { id: 1, role: 'company_admin' };
    const store = createTestStore(authState(user));

    await store.dispatch(apiSlice.endpoints.getProducts.initiate({ page: 1 }));

    store.dispatch(setCredentials({ user, accessToken: 'a-new', refreshToken: 'refresh-1' }));

    expect(JSON.stringify(store.getState().api)).toContain('Секретный товар компании А');
  });
});

describe('Обновление токена', () => {
  it('параллельные 401 дают один запрос к /auth/jwt/refresh/ и не разлогинивают', async () => {
    let refreshRequests = 0;
    const { calls } = mockFetch(async (request) => {
      const { pathname } = new URL(request.url);

      if (pathname.endsWith('/auth/jwt/refresh/')) {
        refreshRequests += 1;
        // Бэкенд с BLACKLIST_AFTER_ROTATION гасит старый refresh после первого
        // использования — второй запрос обязан не понадобиться.
        return refreshRequests === 1
          ? jsonOk({ access: 'access-2', refresh: 'refresh-2' })
          : jsonOk({ detail: 'Token is blacklisted' }, 401);
      }

      const auth = request.headers.get('Authorization');
      if (auth === 'Bearer access-1') {
        return jsonOk({ detail: 'expired' }, 401);
      }

      return jsonOk({ results: [] });
    });

    const store = createTestStore(authState({ id: 1, role: 'manager' }));

    await Promise.all([
      store.dispatch(apiSlice.endpoints.getProducts.initiate({ page: 1 })),
      store.dispatch(apiSlice.endpoints.getWarehouses.initiate({ page: 1 })),
      store.dispatch(apiSlice.endpoints.getCashboxes.initiate({ page: 1 })),
    ]);

    expect(refreshRequests).toBe(1);
    expect(store.getState().auth.isAuthenticated).toBe(true);
    expect(store.getState().auth.accessToken).toBe('access-2');
    // Ротированный refresh сохранён — иначе следующее обновление уйдёт с
    // уже погашенным токеном.
    expect(store.getState().auth.refreshToken).toBe('refresh-2');
    expect(calls.length).toBeGreaterThan(0);
  });
});

describe('Сессия в localStorage', () => {
  it('битый профиль при живом токене не считается сессией', async () => {
    localStorage.setItem('accessToken', 'access-1');
    localStorage.setItem('user', '{"id":1,');

    vi.resetModules();
    const { default: freshAuthReducer } = await import('@store/slices/authSlice');
    const state = freshAuthReducer(undefined, { type: '@@INIT' });

    expect(state).toMatchObject({ isAuthenticated: false, user: null });
    expect(localStorage.getItem('accessToken')).toBeNull();
  });

  it('ответ без токенов сессию не создаёт', () => {
    const store = createTestStore();

    store.dispatch(setCredentials({ user: { id: 9 }, accessToken: undefined, refreshToken: undefined }));

    expect(store.getState().auth.isAuthenticated).toBe(false);
    expect(localStorage.getItem('accessToken')).toBeNull();
  });
});

describe('Касса', () => {
  it('повторный F9 во время оплаты не создаёт вторую продажу', async () => {
    const { calls } = mockFetch(async (request) => {
      const { pathname } = new URL(request.url);

      if (pathname.endsWith('/cash-shifts/current/')) return jsonOk(SHIFT);
      if (pathname.endsWith('/products/by-barcode/')) return jsonOk(PRODUCT);
      if (pathname === '/sales/' && request.method === 'POST') {
        return jsonOk({ id: 901, number: 'R-901' }, 201);
      }
      if (pathname.includes('/pay/')) {
        await new Promise((resolve) => setTimeout(resolve, 50));
        return jsonOk({ id: 901, number: 'R-901' });
      }
      return jsonOk({ results: [] });
    });

    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    await scanProduct();

    fireEvent.keyDown(window, { key: 'F9' });
    await waitFor(() => expect(calls.some((c) => c.pathname.includes('/pay/'))).toBe(true));
    fireEvent.keyDown(window, { key: 'F9' });

    await new Promise((resolve) => setTimeout(resolve, 100));

    const created = calls.filter((c) => c.pathname === '/sales/' && c.method === 'POST');
    expect(created.length).toBe(1);
  });

  it('после падения /pay/ повтор доплачивает ту же продажу, а не создаёт дубль', async () => {
    let payAttempts = 0;
    const { calls } = mockFetch(async (request) => {
      const { pathname } = new URL(request.url);

      if (pathname.endsWith('/cash-shifts/current/')) return jsonOk(SHIFT);
      if (pathname.endsWith('/products/by-barcode/')) return jsonOk(PRODUCT);
      if (pathname === '/sales/' && request.method === 'POST') {
        return jsonOk({ id: 901, number: 'R-901' }, 201);
      }
      if (pathname.includes('/pay/')) {
        payAttempts += 1;
        return payAttempts === 1
          ? jsonOk({ detail: 'Касса недоступна' }, 500)
          : jsonOk({ id: 901, number: 'R-901' });
      }
      return jsonOk({ results: [] });
    });

    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    await scanProduct();

    fireEvent.keyDown(window, { key: 'F9' });
    await waitFor(() => expect(payAttempts).toBe(1));

    fireEvent.keyDown(window, { key: 'F9' });
    await waitFor(() => expect(payAttempts).toBe(2));

    const created = calls.filter((c) => c.pathname === '/sales/' && c.method === 'POST');
    expect(created.length).toBe(1);
  });

  it('«Без сдачи» вносит ровно ту сумму, что напечатана в чеке', async () => {
    mockFetch(async (request) => {
      const { pathname } = new URL(request.url);
      if (pathname.endsWith('/cash-shifts/current/')) return jsonOk(SHIFT);
      if (pathname.endsWith('/products/by-barcode/')) return jsonOk(PRODUCT);
      return jsonOk({ results: [] });
    });

    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    await scanProduct();

    // 10.10 * 3 в double = 30.299999999999997, в чеке — 30.30.
    const quantity = document.querySelector('.ant-input-number-input');
    fireEvent.change(quantity, { target: { value: '3' } });
    fireEvent.blur(quantity);
    await screen.findByText('30.30');

    fireEvent.click(screen.getByText('Без сдачи'));

    // Компонент Input превращает placeholder в <label>, если явного нет.
    expect(screen.getByLabelText('Внесенная сумма').value).toBe('30.30');
  });

  it('нечисловая цена не даёт NaN и блокирует кнопку', async () => {
    mockFetch(async (request) => {
      const { pathname } = new URL(request.url);
      if (pathname.endsWith('/cash-shifts/current/')) return jsonOk(SHIFT);
      if (pathname.endsWith('/products/by-barcode/')) {
        return jsonOk({ ...PRODUCT, selling_price: '1 200.00' });
      }
      return jsonOk({ results: [] });
    });

    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    await scanProduct();

    expect(document.body.textContent).not.toContain('NaN');
    expect(screen.getByRole('button', { name: /Пробить чек/i })).toBeDisabled();
  });

  // QR на экран не выводится: на кассе лежит распечатанный QR, кассиру нужна только сумма.
  it('MBank QR доступен из переключателя способов оплаты: сумма к переводу и оплата методом qr_mbank', async () => {
    const { calls } = mockFetch(async (request) => {
      const { pathname } = new URL(request.url);
      if (pathname.endsWith('/cash-shifts/current/')) return jsonOk(SHIFT);
      if (pathname.endsWith('/products/by-barcode/')) return jsonOk(PRODUCT);
      if (pathname === '/sales/' && request.method === 'POST') return jsonOk({ id: 901, number: 'R-901' }, 201);
      if (pathname.includes('/pay/')) return jsonOk({ detail: 'ok' });
      return jsonOk({ results: [] });
    });

    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    await scanProduct();

    fireEvent.click(screen.getByText('MBank QR'));

    expect(await screen.findByText(/Покупатель сканирует QR на кассе и переводит/)).toHaveTextContent('10.10 сом');

    fireEvent.keyDown(window, { key: 'F9' });
    await waitFor(() => expect(calls.some((call) => call.pathname.includes('/pay/'))).toBe(true));
    const pay = calls.find((call) => call.pathname.includes('/pay/'));
    expect(pay.body.payments).toEqual([{ method: 'qr_mbank', amount: '10.10', cashbox: 3 }]);
  });
});

describe('Настройки', () => {
  it('водитель не видит форму реквизитов компании', async () => {
    mockFetch(() => jsonOk({ results: [{ id: 1, name: 'ОсОО КАМПА', inn: '1234567890' }] }));

    renderWithProviders(<SettingsPage />, { role: 'driver', route: '/settings' });

    await screen.findByRole('button', { name: 'Сохранить настройки' });
    expect(screen.queryByRole('button', { name: 'Сохранить настройки компании' })).toBeNull();
    expect(screen.queryByDisplayValue('ОсОО КАМПА')).toBeNull();
  });

  it('«Сохранить настройки» действительно сохраняет тему', async () => {
    mockFetch(() => jsonOk({ results: [{ id: 1, name: 'ОсОО КАМПА', inn: '1234567890' }] }));

    renderWithProviders(<SettingsPage />, { role: 'company_admin', route: '/settings' });

    fireEvent.click(await screen.findByRole('button', { name: 'Сохранить настройки' }));

    await waitFor(() => expect(localStorage.getItem('theme')).toBe('light'));
    expect(localStorage.getItem('language')).toBe('ru');
  });
});

describe('Форматтеры', () => {
  it('пустая дата не превращается в сегодняшнюю', () => {
    expect(formatDate(undefined)).toBe('—');
    expect(formatDate(null)).toBe('—');
    expect(formatDate('')).toBe('—');
    expect(formatDate('не дата')).toBe('—');
    expect(formatDate('2026-07-16')).toBe('16.07.2026');
  });

  it('валюта проекта — сом, а не рубль', () => {
    expect(formatCurrency(1500)).toContain('сом');
    expect(formatCurrency(1500)).not.toContain('₽');
  });

  it('truncateText переживает null', () => {
    expect(truncateText(null)).toBe('');
    expect(truncateText(undefined)).toBe('');
    expect(truncateText('короткий')).toBe('короткий');
  });
});

describe('useGetProductsQuery подключён', () => {
  it('хук существует (защита от опечатки в импортах теста)', () => {
    expect(typeof useGetProductsQuery).toBe('function');
  });
});
