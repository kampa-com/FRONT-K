import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import CashierDeskPage from '../CashierDeskPage';
import { jsonOk, mockFetch } from '@/test/apiHarness';
import { renderWithProviders } from '@/test/renderWithProviders';

const SHIFT = { id: 5, cashbox: 3, company: 7, status: 'open' };
const PRODUCT = { id: 11, name: 'Куртка', selling_price: '1200.00', total_stock: 10 };

const respond = () =>
  mockFetch(async (request) => {
    const url = new URL(request.url);
    if (url.port === '9101') return jsonOk({ ok: true });
    const { pathname } = url;
    if (pathname.endsWith('/cash-shifts/current/')) return jsonOk(SHIFT);
    if (pathname.endsWith('/products/by-barcode/')) return jsonOk(PRODUCT);
    if (pathname === '/sales/' && request.method === 'POST') {
      return jsonOk({ id: 901, number: 'R-901', total_amount: '1000.00' }, 201);
    }
    if (pathname.includes('/pay/')) return jsonOk({ detail: 'ok', receipt_text: 'ЧЕК' });
    return jsonOk({ results: [] });
  });

const renderDesk = async () => {
  renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
  const input = await screen.findByLabelText('Скан или название товара');
  fireEvent.change(input, { target: { value: '2110000001360' } });
  fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });
  await screen.findByText('Куртка');
};

// Поле скидки открывается ссылкой «+ Скидка на чек».
const setDiscount = (value) => {
  if (!screen.queryByLabelText('Скидка, сом')) {
    fireEvent.click(screen.getByRole('button', { name: /Скидка на чек/ }));
  }
  fireEvent.change(screen.getByLabelText('Скидка, сом'), { target: { value } });
};

const saleCall = (calls) => calls.find((call) => call.pathname === '/sales/' && call.method === 'POST');
const payCall = (calls) => calls.find((call) => call.pathname.includes('/pay/'));

describe('Касса — скидка на чек', () => {
  beforeEach(() => localStorage.clear());

  afterEach(() => vi.unstubAllGlobals());

  it('скидка 200 сом уменьшает итог, видна сумма до скидки', async () => {
    respond();
    await renderDesk();

    setDiscount('200');

    // Итог есть и в карточке оплаты, и в нижней полосе для телефона.
    expect(screen.getAllByText('1000.00 сом').length).toBeGreaterThan(0);
    expect(screen.getByText('Сумма 1200.00 · скидка −200.00')).toBeInTheDocument();
  });

  it('скидка уходит на сервер, оплачивается сумма со скидкой', async () => {
    const { calls } = respond();
    await renderDesk();
    setDiscount('200');

    fireEvent.keyDown(window, { key: 'F9' });

    await waitFor(() => expect(payCall(calls)).toBeTruthy());
    expect(saleCall(calls).body.discount_amount).toBe('200.00');
    expect(payCall(calls).body.payments[0].amount).toBe('1000.00');
  });

  it('без скидки поле discount_amount не отправляется', async () => {
    const { calls } = respond();
    await renderDesk();

    fireEvent.keyDown(window, { key: 'F9' });

    await waitFor(() => expect(payCall(calls)).toBeTruthy());
    expect(saleCall(calls).body).not.toHaveProperty('discount_amount');
    // Без имени сервер отклонял чек администратора и менеджера.
    expect(saleCall(calls).body.retail_customer_name).toBe('Розничный покупатель');
    expect(payCall(calls).body.payments[0].amount).toBe('1200.00');
  });

  it('скидка больше суммы чека: ошибка, кнопка заблокирована, чек не создаётся', async () => {
    const { calls } = respond();
    await renderDesk();

    setDiscount('1500');

    expect(screen.getByRole('alert')).toHaveTextContent('Скидка больше суммы чека');
    expect(screen.getByRole('button', { name: /Пробить чек/i })).toBeDisabled();
    fireEvent.keyDown(window, { key: 'F9' });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(saleCall(calls)).toBeUndefined();
  });

  it('запятая в скидке понимается как дробная часть, буквы отбрасываются', async () => {
    respond();
    await renderDesk();

    setDiscount('150,5abc');

    expect(screen.getByLabelText('Скидка, сом').value).toBe('150,5');
    // Итог есть и в карточке оплаты, и в нижней полосе для телефона.
    expect(screen.getAllByText('1049.50 сом').length).toBeGreaterThan(0);
  });

  it('после пробития чека скидка сбрасывается', async () => {
    const { calls } = respond();
    await renderDesk();
    setDiscount('200');

    fireEvent.keyDown(window, { key: 'F9' });

    await waitFor(() => expect(payCall(calls)).toBeTruthy());
    // Поле скидки закрылось вместе со сброшенным значением.
    await waitFor(() => expect(screen.queryByLabelText('Скидка, сом')).not.toBeInTheDocument());
  });
});
