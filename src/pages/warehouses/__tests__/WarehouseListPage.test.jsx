import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import WarehouseListPage from '../WarehouseListPage';
import { renderWithProviders } from '@/test/renderWithProviders';
import { jsonOk, mockFetch } from '@/test/apiHarness';

const warehouses = {
  count: 1,
  results: [{ id: 7, name: 'Жигитстайл1', address: 'Ош', is_active: true }],
};

const PROTECTED_MESSAGE =
  'Склад нельзя удалить: к нему привязаны товары или документы (продажи, закупки).';

describe('Склады — удаление', () => {
  it('показывает причину отказа от сервера, а не общую ошибку', async () => {
    mockFetch((request) =>
      request.method === 'DELETE' ? jsonOk({ detail: PROTECTED_MESSAGE }, 400) : jsonOk(warehouses)
    );
    renderWithProviders(<WarehouseListPage />, { route: '/warehouses' });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Удалить склад Жигитстайл1' }));

    expect(await screen.findByText(PROTECTED_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByText('Склад успешно удален')).not.toBeInTheDocument();
  });

  it('если у ответа нет текста — запасное сообщение', async () => {
    mockFetch((request) => (request.method === 'DELETE' ? jsonOk({}, 500) : jsonOk(warehouses)));
    renderWithProviders(<WarehouseListPage />, { route: '/warehouses' });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Удалить склад Жигитстайл1' }));

    expect(await screen.findByText('Ошибка при удалении склада')).toBeInTheDocument();
  });

  it('успешное удаление отправляет DELETE и сообщает об успехе', async () => {
    const { calls } = mockFetch((request) =>
      request.method === 'DELETE' ? new Response(null, { status: 204 }) : jsonOk(warehouses)
    );
    renderWithProviders(<WarehouseListPage />, { route: '/warehouses' });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Удалить склад Жигитстайл1' }));

    await waitFor(() => expect(calls.some((call) => call.method === 'DELETE')).toBe(true));
    expect(calls.find((call) => call.method === 'DELETE').pathname).toBe('/warehouses/7/');
    expect(await screen.findByText('Склад успешно удален')).toBeInTheDocument();
  });
});
