import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import LoginPage from '../LoginPage';
import { renderWithProviders } from '@/test/renderWithProviders';
import { jsonOk, mockFetch } from '@/test/apiHarness';

const fillAndSubmit = async (email = 'user@kampa.kg', password = 'secret123') => {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/почта/i), email);
  await user.type(screen.getByLabelText(/пароль/i), password);
  await user.click(screen.getByRole('button', { name: /войти/i }));
};

const renderLogin = (route = '/login') =>
  renderWithProviders(<LoginPage />, {
    role: null,
    route,
    routes: [{ path: '/finance', element: <div>страница финансов</div> }],
  });

describe('Авторизация', () => {
  it('успешный вход: токены сохранены, профиль загружен, редирект по from', async () => {
    const { calls } = mockFetch((request, callNumber) =>
      callNumber === 1
        ? jsonOk({ access: 'access-1', refresh: 'refresh-1' })
        : jsonOk({ id: 1, email: 'user@kampa.kg', role: 'manager' })
    );
    const { store } = renderLogin('/login?from=%2Ffinance');

    await fillAndSubmit();

    await waitFor(() => expect(store.getState().auth.isAuthenticated).toBe(true));
    expect(calls[0].pathname).toBe('/auth/jwt/create/');
    expect(calls[0].body).toEqual({ email: 'user@kampa.kg', password: 'secret123' });
    expect(calls[1].pathname).toBe('/users/me/');
    expect(store.getState().auth.user).toMatchObject({ role: 'manager' });
    expect(localStorage.getItem('accessToken')).toBe('access-1');
    expect(await screen.findByText('страница финансов')).toBeInTheDocument();
  });

  it('неверный пароль (401): показывает ошибку и не пускает внутрь', async () => {
    mockFetch(() => jsonOk({ detail: 'No active account' }, 401));
    const { store } = renderLogin();

    await fillAndSubmit('user@kampa.kg', 'wrong-pass');

    expect(await screen.findByText('Неверный email или пароль')).toBeInTheDocument();
    expect(store.getState().auth.isAuthenticated).toBe(false);
  });

  it('ошибка валидации (400): показывает текст поля от сервера', async () => {
    mockFetch(() => jsonOk({ email: ['Пользователь не найден'] }, 400));
    renderLogin();

    await fillAndSubmit();

    expect(await screen.findByText('Пользователь не найден')).toBeInTheDocument();
  });

  it('ошибка сервера (500): показывает общий текст, а не HTML', async () => {
    mockFetch(() => new Response('<html>Server Error</html>', { status: 500 }));
    renderLogin();

    await fillAndSubmit();

    expect(await screen.findByText('Ошибка входа. Попробуйте позже.')).toBeInTheDocument();
  });

  it('ответ без токенов не создаёт сессию', async () => {
    mockFetch(() => jsonOk({ detail: 'ok' }));
    const { store } = renderLogin();

    await fillAndSubmit();

    expect(await screen.findByText('Сервер не вернул токены авторизации')).toBeInTheDocument();
    expect(store.getState().auth.isAuthenticated).toBe(false);
  });

  it('клиентская валидация не отправляет пустую форму', async () => {
    const { calls } = mockFetch();
    renderLogin();

    await userEvent.setup().click(screen.getByRole('button', { name: /войти/i }));

    expect(await screen.findByText(/введите вашу почту/i)).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('сессия создаётся даже если профиль не загрузился', async () => {
    mockFetch((request, callNumber) =>
      callNumber === 1 ? jsonOk({ access: 'access-1', refresh: 'refresh-1' }) : jsonOk({}, 500)
    );
    const { store } = renderLogin();

    await fillAndSubmit();

    await waitFor(() => expect(store.getState().auth.isAuthenticated).toBe(true));
    expect(store.getState().auth.user).toBeNull();
  });
});
