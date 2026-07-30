import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import CashboxListPage from '../CashboxListPage';
import { renderWithProviders } from '@/test/renderWithProviders';
import { jsonOk, mockFetch } from '@/test/apiHarness';

const cashboxes = {
  count: 2,
  results: [
    { id: 1, name: 'Основная касса', type: 'cash', currency: 'KGS', balance: '15000.00', is_active: true },
    { id: 2, name: 'Расчётный счёт', type: 'bank', currency: 'KGS', balance: '40000.00', is_active: false },
  ],
};

describe('Кассы — CRUD', () => {
  it('читает список, показывает тип, статус и общий баланс', async () => {
    mockFetch(() => jsonOk(cashboxes));
    renderWithProviders(<CashboxListPage />, { route: '/finance/cashboxes' });

    expect(await screen.findByText('Основная касса')).toBeInTheDocument();
    expect(screen.getByText(/Наличные · Активна/)).toBeInTheDocument();
    expect(screen.getByText(/Банковский счет · Неактивна/)).toBeInTheDocument();
    expect(screen.getByText(/55[\s\u00a0]000 KGS/)).toBeInTheDocument();
  });

  it('создаёт кассу: отправляет корректный POST и обновляет список', async () => {
    const { calls } = mockFetch((request) =>
      request.method === 'POST' ? jsonOk({ id: 3 }, 201) : jsonOk(cashboxes)
    );
    renderWithProviders(<CashboxListPage />, { route: '/finance/cashboxes' });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: /добавить кассу/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Название'), 'Касса №3');
    await user.click(within(dialog).getByRole('button', { name: /создать/i }));

    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    const created = calls.find((call) => call.method === 'POST');
    expect(created.pathname).toBe('/cashboxes/');
    expect(created.body).toEqual({ name: 'Касса №3', type: 'cash', currency: 'KGS', is_active: true });
    // После создания список перезапрашивается (инвалидация тега Cashbox)
    await waitFor(() => expect(calls.filter((call) => call.method === 'GET').length).toBeGreaterThan(1));
  });

  it('не отправляет форму без названия', async () => {
    const { calls } = mockFetch(() => jsonOk(cashboxes));
    renderWithProviders(<CashboxListPage />, { route: '/finance/cashboxes' });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: /добавить кассу/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /создать/i }));

    expect(await screen.findByText('Введите название')).toBeInTheDocument();
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
  });

  it('показывает ошибку сервера при создании и не закрывает форму', async () => {
    mockFetch((request) =>
      request.method === 'POST' ? jsonOk({ name: ['Касса уже существует'] }, 400) : jsonOk(cashboxes)
    );
    renderWithProviders(<CashboxListPage />, { route: '/finance/cashboxes' });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: /добавить кассу/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Название'), 'Основная касса');
    await user.click(within(dialog).getByRole('button', { name: /создать/i }));

    expect(await screen.findByText('Ошибка при создании кассы')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('фильтры уходят в запрос и сбрасывают страницу', async () => {
    const { calls } = mockFetch(() => jsonOk(cashboxes));
    renderWithProviders(<CashboxListPage />, { route: '/finance/cashboxes' });
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText(/поиск по названию/i), 'осн');

    await waitFor(() => expect(calls.at(-1).query.search).toBe('осн'));
    expect(calls.at(-1).query.page).toBe('1');
  });

  it('ошибка загрузки списка (500) показывает сообщение', async () => {
    mockFetch(() => jsonOk({ detail: 'server error' }, 500));
    renderWithProviders(<CashboxListPage />, { route: '/finance/cashboxes' });

    expect(await screen.findByText('Ошибка при загрузке касс')).toBeInTheDocument();
  });

  it('пустой список не ломает страницу', async () => {
    mockFetch(() => jsonOk({ count: 0, results: [] }));
    renderWithProviders(<CashboxListPage />, { route: '/finance/cashboxes' });

    expect(await screen.findByText('Общий баланс')).toBeInTheDocument();
    expect(screen.getByText(/^0 KGS$/)).toBeInTheDocument();
  });
});
