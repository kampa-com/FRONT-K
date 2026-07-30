import { beforeEach, describe, expect, it } from 'vitest';
import { apiSlice } from '@api/apiSlice';
import { createTestStore, jsonOk, mockFetch } from '@/test/apiHarness';

const authState = (overrides = {}) => ({
  auth: {
    user: { id: 1, role: 'manager' },
    accessToken: 'access-1',
    refreshToken: 'refresh-1',
    isAuthenticated: true,
    ...overrides,
  },
});

const unauthorized = () => new Response(JSON.stringify({ detail: 'token expired' }), { status: 401 });

describe('apiSlice — базовый запрос', () => {
  // window.location в jsdom подменить нельзя, поэтому редирект проверяем
  // косвенно: сессия должна быть очищена (logout), а не по факту навигации.
  beforeEach(() => {
    window.history.pushState({}, '', '/finance');
  });

  it('подставляет Bearer-токен и Content-Type', async () => {
    const { calls } = mockFetch();
    const store = createTestStore(authState());

    await store.dispatch(apiSlice.endpoints.getCurrentUser.initiate());

    expect(calls[0].headers.authorization).toBe('Bearer access-1');
    expect(calls[0].headers['content-type']).toBe('application/json');
  });

  it('не шлёт Authorization без токена', async () => {
    const { calls } = mockFetch();
    const store = createTestStore(
      authState({ accessToken: null, refreshToken: null, isAuthenticated: false })
    );

    await store.dispatch(apiSlice.endpoints.getCurrentUser.initiate());

    expect(calls[0].headers.authorization).toBeUndefined();
  });

  describe('перевыпуск токена по 401', () => {
    it('обновляет токен и повторяет исходный запрос', async () => {
      const { calls } = mockFetch((request, callNumber) => {
        if (callNumber === 1) return unauthorized();
        if (callNumber === 2) return jsonOk({ access: 'access-2' });
        return jsonOk({ id: 1, email: 'a@b.kg' });
      });
      const store = createTestStore(authState());

      const result = await store.dispatch(apiSlice.endpoints.getCurrentUser.initiate());

      expect(calls.map((call) => call.pathname)).toEqual([
        '/users/me/',
        '/auth/jwt/refresh/',
        '/users/me/',
      ]);
      expect(calls[1].body).toEqual({ refresh: 'refresh-1' });
      // Повторный запрос уходит уже с новым токеном
      expect(calls[2].headers.authorization).toBe('Bearer access-2');
      expect(result.data).toEqual({ id: 1, email: 'a@b.kg' });
      expect(store.getState().auth.accessToken).toBe('access-2');
    });

    it('разлогинивает и уводит на /login, если refresh-токена нет', async () => {
      const { calls } = mockFetch(() => unauthorized());
      const store = createTestStore(authState({ refreshToken: null }));

      await store.dispatch(apiSlice.endpoints.getCurrentUser.initiate());

      expect(calls).toHaveLength(1);
      expect(store.getState().auth.isAuthenticated).toBe(false);
      expect(store.getState().auth.accessToken).toBeNull();
    });

    it('разлогинивает, если refresh не вернул новый access', async () => {
      const { calls } = mockFetch((request, callNumber) =>
        callNumber === 1 ? unauthorized() : jsonOk({ detail: 'invalid refresh' }, 401)
      );
      const store = createTestStore(authState());

      await store.dispatch(apiSlice.endpoints.getCurrentUser.initiate());

      expect(calls.map((call) => call.pathname)).toEqual(['/users/me/', '/auth/jwt/refresh/']);
      expect(store.getState().auth.isAuthenticated).toBe(false);
    });

    it('разлогинивает, если повтор после refresh снова отдал 401', async () => {
      const { calls } = mockFetch((request, callNumber) =>
        callNumber === 2 ? jsonOk({ access: 'access-2' }) : unauthorized()
      );
      const store = createTestStore(authState());

      await store.dispatch(apiSlice.endpoints.getCurrentUser.initiate());

      expect(calls).toHaveLength(3);
      expect(store.getState().auth.isAuthenticated).toBe(false);
    });

    it('не пытается обновить токен для самих /auth/-запросов', async () => {
      const { calls } = mockFetch(() => unauthorized());
      const store = createTestStore(authState());

      await store.dispatch(
        apiSlice.endpoints.login.initiate({ email: 'a@b.kg', password: 'bad' })
      );

      expect(calls).toHaveLength(1);
      expect(calls[0].pathname).toBe('/auth/jwt/create/');
      // Неверный пароль не должен выкидывать пользователя из уже открытой сессии
      expect(store.getState().auth.isAuthenticated).toBe(true);
    });

    it('не трогает сессию на других ошибках (403/500)', async () => {
      const { calls } = mockFetch(() => jsonOk({ detail: 'forbidden' }, 403));
      const store = createTestStore(authState());

      await store.dispatch(apiSlice.endpoints.getTenants.initiate({ page: 1 }));

      expect(calls).toHaveLength(1);
      expect(store.getState().auth.isAuthenticated).toBe(true);
    });
  });
});
