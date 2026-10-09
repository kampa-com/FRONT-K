import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProductLabelModal from '../ProductLabelModal';
import { jsonOk, mockFetch } from '@/test/apiHarness';
import { renderWithProviders } from '@/test/renderWithProviders';

const WITH_CODE = { id: 11, name: 'Футболка Basic', selling_price: '1450.00', barcode: '2110000001360' };
const WITHOUT_CODE = { id: 12, name: 'Шапка', selling_price: '500.00', barcode: '' };

// agent: 'ok' | 'down' | '503' | 'error'; patch: 'ok' | 'dup'
const respond = ({ agent = 'ok', patch = 'ok' } = {}) =>
  mockFetch(async (request) => {
    const url = new URL(request.url);

    if (url.port === '9101') {
      if (agent === 'down') throw new TypeError('Failed to fetch');
      if (agent === '503') return jsonOk({ error: 'Принтер этикеток не настроен' }, 503);
      if (agent === 'error') return jsonOk({ error: 'Нет бумаги в принтере этикеток' }, 500);
      return jsonOk({ ok: true, barcode_drawn: true });
    }
    if (url.pathname === '/products/generate-barcode/') return jsonOk({ barcode: '2110000001827' });
    if (url.pathname === '/products/12/' && request.method === 'PATCH') {
      return patch === 'ok'
        ? jsonOk({ id: 12, barcode: '2110000001827' })
        : jsonOk({ barcode: ['Этот штрихкод уже у товара «Платье».'] }, 400);
    }
    return jsonOk({ results: [] });
  });

const renderModal = (product, onClose = vi.fn()) => {
  renderWithProviders(<ProductLabelModal product={product} open onClose={onClose} />, { role: 'manager' });
  return onClose;
};

const agentCalls = (calls) => calls.filter((call) => call.url.port === '9101');

describe('ProductLabelModal', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('показывает название, штрихкод и цену', () => {
    respond();
    renderModal(WITH_CODE);

    expect(screen.getByText('Футболка Basic')).toBeInTheDocument();
    expect(screen.getByText('2110000001360')).toBeInTheDocument();
    expect(screen.getByText(/1\s450 сом/)).toBeInTheDocument();
  });

  it('печатает выбранное число этикеток и закрывается', async () => {
    const { calls } = respond();
    const onClose = renderModal(WITH_CODE);
    const user = userEvent.setup();

    const copies = screen.getByLabelText('Сколько этикеток');
    await user.clear(copies);
    await user.type(copies, '7');
    await user.click(screen.getByRole('button', { name: /Напечатать/ }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(agentCalls(calls)[0].body).toEqual({
      name: 'Футболка Basic',
      price: '1450.00',
      barcode: '2110000001360',
      copies: 7,
    });
    expect(calls.some((call) => call.pathname === '/products/generate-barcode/')).toBe(false);
  });

  it('по умолчанию печатается одна этикетка', async () => {
    const { calls } = respond();
    renderModal(WITH_CODE);

    fireEvent.click(screen.getByRole('button', { name: /Напечатать/ }));

    await waitFor(() => expect(agentCalls(calls)).toHaveLength(1));
    expect(agentCalls(calls)[0].body.copies).toBe(1);
  });

  it('у товара нет штрихкода: код создаётся, сохраняется в карточке и только потом печатается', async () => {
    const { calls } = respond();
    const onClose = renderModal(WITHOUT_CODE);

    expect(screen.getByText(/нет штрихкода/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Создать код и напечатать/ }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const order = calls.map((call) => `${call.method} ${call.url.port === '9101' ? 'agent' : call.pathname}`);
    expect(order).toEqual([
      'POST /products/generate-barcode/',
      'PATCH /products/12/',
      'POST agent',
    ]);
    expect(calls[1].body).toEqual({ barcode: '2110000001827' });
    expect(agentCalls(calls)[0].body.barcode).toBe('2110000001827');
  });

  it('штрихкод не удалось сохранить: этикетка не печатается, окно остаётся', async () => {
    const { calls } = respond({ patch: 'dup' });
    const onClose = renderModal(WITHOUT_CODE);

    fireEvent.click(screen.getByRole('button', { name: /Создать код и напечатать/ }));

    expect(await screen.findByText('Этот штрихкод уже у товара «Платье».')).toBeInTheDocument();
    expect(agentCalls(calls)).toHaveLength(0);
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each([
    ['down', /Агент печати не запущен/],
    ['503', /не настроен принтер этикеток/],
    ['error', /Нет бумаги в принтере этикеток/],
  ])('сбой печати (%s): понятное сообщение, окно остаётся открытым', async (agent, text) => {
    respond({ agent });
    const onClose = renderModal(WITH_CODE);

    fireEvent.click(screen.getByRole('button', { name: /Напечатать/ }));

    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('пока печатается, повторное нажатие невозможно', async () => {
    let release;
    mockFetch(async (request) => {
      if (new URL(request.url).port === '9101') {
        await new Promise((resolve) => {
          release = resolve;
        });
      }
      return jsonOk({ ok: true });
    });
    renderModal(WITH_CODE);

    fireEvent.click(screen.getByRole('button', { name: /Напечатать/ }));

    await waitFor(() => expect(screen.getByRole('button', { name: /Напечатать/ })).toBeDisabled());
    release();
  });

  it('без товара окно ничего не рисует', () => {
    respond();
    renderWithProviders(<ProductLabelModal product={null} open onClose={() => {}} />, { role: 'manager' });

    expect(screen.queryByText('Печать этикеток')).not.toBeInTheDocument();
  });
});
