import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import CashierDeskPage from '../CashierDeskPage';
import { jsonOk, mockFetch } from '@/test/apiHarness';
import { renderWithProviders } from '@/test/renderWithProviders';

const SHIFT = { id: 5, cashbox: 3, company: 7, status: 'open' };
const PRODUCT = { id: 11, name: 'Вода', selling_price: '10.10', total_stock: 100 };
const RECEIPT = 'КАМПА\nЧек №: R-901\nИТОГО к оплате: 10.10 сом\n';

const scanProduct = async () => {
  const input = await screen.findByLabelText('Штрих-код (сканер)');
  fireEvent.change(input, { target: { value: '4600000000017' } });
  fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });
  await screen.findByText('Вода');
};

const respond = ({ receiptText = RECEIPT, payStatus = 200 } = {}) =>
  mockFetch(async (request) => {
    const { pathname } = new URL(request.url);
    if (pathname.endsWith('/cash-shifts/current/')) return jsonOk(SHIFT);
    if (pathname.endsWith('/products/by-barcode/')) return jsonOk(PRODUCT);
    if (pathname === '/sales/' && request.method === 'POST') return jsonOk({ id: 901, number: 'R-901' }, 201);
    if (pathname.includes('/pay/')) {
      return payStatus === 200
        ? jsonOk({ detail: 'ok', sale: { id: 901, number: 'R-901' }, receipt_text: receiptText })
        : jsonOk({ detail: 'Касса недоступна' }, payStatus);
    }
    return jsonOk({ results: [] });
  });

describe('Касса — печать чека после оплаты', () => {
  let printSpy;

  beforeEach(() => {
    localStorage.clear();
    printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
  });

  afterEach(() => {
    printSpy.mockRestore();
    vi.unstubAllGlobals();
  });

  it('после оплаты чек сам уходит на печать, ширина ленты передаётся серверу', async () => {
    const { calls } = respond();
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    await scanProduct();

    fireEvent.keyDown(window, { key: 'F9' });

    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
    expect((await screen.findByTestId('receipt-print-root')).querySelector('pre').textContent).toBe(RECEIPT);
    const pay = calls.find((call) => call.pathname.includes('/pay/'));
    expect(pay.body.receipt_width).toBe(32);
  });

  it('лента 80 мм: серверу уходит 42 символа в строке', async () => {
    localStorage.setItem('kampa-receipt-printer', JSON.stringify({ auto: true, paper: '80' }));
    const { calls } = respond();
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    await scanProduct();

    fireEvent.keyDown(window, { key: 'F9' });

    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
    expect(calls.find((call) => call.pathname.includes('/pay/')).body.receipt_width).toBe(42);
  });

  it('автопечать выключена: чек не печатается, но доступна кнопка «Повторить»', async () => {
    localStorage.setItem('kampa-receipt-printer', JSON.stringify({ auto: false, paper: '58' }));
    respond();
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    await scanProduct();

    fireEvent.keyDown(window, { key: 'F9' });

    const reprint = await screen.findByRole('button', { name: /Повторить/ });
    await waitFor(() => expect(reprint).toBeEnabled());
    expect(printSpy).not.toHaveBeenCalled();

    fireEvent.click(reprint);

    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
  });

  it('до первого чека «Повторить» неактивна', async () => {
    respond();
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });

    expect(await screen.findByRole('button', { name: /Повторить/ })).toBeDisabled();
  });

  it('если оплата не прошла, ничего не печатается', async () => {
    respond({ payStatus: 500 });
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    await scanProduct();

    fireEvent.keyDown(window, { key: 'F9' });
    await new Promise((resolve) => setTimeout(resolve, 200));

    expect(printSpy).not.toHaveBeenCalled();
    expect(screen.queryByTestId('receipt-print-root')).not.toBeInTheDocument();
  });

  it('сервер не прислал текст чека: оплата проходит, печатать нечего и ошибок нет', async () => {
    respond({ receiptText: '' });
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    await scanProduct();

    fireEvent.keyDown(window, { key: 'F9' });
    await new Promise((resolve) => setTimeout(resolve, 200));

    expect(printSpy).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Повторить/ })).toBeDisabled();
  });
});
