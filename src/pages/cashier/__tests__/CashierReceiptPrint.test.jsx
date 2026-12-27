import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import CashierDeskPage from '../CashierDeskPage';
import { jsonOk, mockFetch } from '@/test/apiHarness';
import { renderWithProviders } from '@/test/renderWithProviders';

const SHIFT = { id: 5, cashbox: 3, company: 7, status: 'open' };
const PRODUCT = { id: 11, name: 'Вода', selling_price: '10.10', total_stock: 100 };
const RECEIPT = 'КАМПА\nЧек №: R-901\nИТОГО к оплате: 10.10 сом\n';

const scanProduct = async () => {
  const input = await screen.findByLabelText('Скан или название товара');
  fireEvent.change(input, { target: { value: '4600000000017' } });
  fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });
  await screen.findByText('Вода');
};

// agent: 'ok' — агент печати отвечает; 'down' — не запущен (сеть недоступна); 'error' — ответил ошибкой
const respond = ({ receiptText = RECEIPT, payStatus = 200, agent = 'ok' } = {}) =>
  mockFetch(async (request) => {
    const url = new URL(request.url);
    if (url.port === '9101') {
      if (agent === 'down') throw new TypeError('Failed to fetch');
      return agent === 'error' ? jsonOk({ error: 'принтер не найден' }, 500) : jsonOk({ ok: true });
    }
    const { pathname } = url;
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

const agentCalls = (calls) => calls.filter((call) => call.url.port === '9101');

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

  it('после оплаты чек сам уходит агенту печати, серверу передаётся ширина 42', async () => {
    const { calls } = respond();
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    await scanProduct();

    fireEvent.keyDown(window, { key: 'F9' });

    await waitFor(() => expect(agentCalls(calls)).toHaveLength(1));
    expect(agentCalls(calls)[0].body).toEqual({ text: RECEIPT });
    expect(calls.find((call) => call.pathname.includes('/pay/')).body.receipt_width).toBe(42);
    expect(await screen.findByText('Чек напечатан')).toBeInTheDocument();
    expect(printSpy).not.toHaveBeenCalled();
  });

  it('агент не запущен: чек печатается через браузер и кассир видит предупреждение', async () => {
    respond({ agent: 'down' });
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    await scanProduct();

    fireEvent.keyDown(window, { key: 'F9' });

    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
    expect(
      (await screen.findByTestId('receipt-print-root')).querySelector('pre').textContent
    ).toBe(RECEIPT);
    expect(await screen.findByText(/Агент печати не запущен/)).toBeInTheDocument();
    // Кассиру сразу подсказывают, как починить печать насовсем.
    expect(screen.getByRole('link', { name: 'Установите приложение КАМПА' })).toHaveAttribute('href', '/app');
  });

  it('агент ответил ошибкой: чек не теряется, печатается через браузер', async () => {
    respond({ agent: 'error' });
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    await scanProduct();

    fireEvent.keyDown(window, { key: 'F9' });

    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
  });

  it('на кассе нет переключателей печати и выбора размера', async () => {
    respond();
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });

    expect(await screen.findByRole('button', { name: 'Тест' })).toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: /Печатать чек/ })).not.toBeInTheDocument();
    expect(screen.queryByText('58 мм')).not.toBeInTheDocument();
    expect(screen.queryByText('Страница по чеку')).not.toBeInTheDocument();
  });

  it('«Тест» печатает тестовый чек без продажи', async () => {
    const { calls } = respond();
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });

    fireEvent.click(await screen.findByRole('button', { name: 'Тест' }));

    await waitFor(() => expect(agentCalls(calls)).toHaveLength(1));
    expect(agentCalls(calls)[0].body.text).toContain('ТЕСТ ПЕЧАТИ');
    expect(calls.some((call) => call.pathname === '/sales/' && call.method === 'POST')).toBe(false);
  });

  it('«Повторить» печатает последний чек ещё раз', async () => {
    const { calls } = respond();
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    await scanProduct();
    fireEvent.keyDown(window, { key: 'F9' });
    await waitFor(() => expect(agentCalls(calls)).toHaveLength(1));

    const reprint = screen.getByRole('button', { name: /Повторить/ });
    await waitFor(() => expect(reprint).toBeEnabled());
    fireEvent.click(reprint);

    await waitFor(() => expect(agentCalls(calls)).toHaveLength(2));
    expect(agentCalls(calls)[1].body).toEqual({ text: RECEIPT });
  });

  it('до первого чека «Повторить» неактивна', async () => {
    respond();
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });

    expect(await screen.findByRole('button', { name: /Повторить/ })).toBeDisabled();
  });

  it('если оплата не прошла, ничего не печатается', async () => {
    const { calls } = respond({ payStatus: 500 });
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    await scanProduct();

    fireEvent.keyDown(window, { key: 'F9' });
    await new Promise((resolve) => setTimeout(resolve, 250));

    expect(agentCalls(calls)).toHaveLength(0);
    expect(printSpy).not.toHaveBeenCalled();
  });

  it('сервер не прислал текст чека: оплата проходит, печатать нечего, ошибок нет', async () => {
    const { calls } = respond({ receiptText: '' });
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    await scanProduct();

    fireEvent.keyDown(window, { key: 'F9' });
    await new Promise((resolve) => setTimeout(resolve, 250));

    expect(agentCalls(calls)).toHaveLength(0);
    expect(printSpy).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Повторить/ })).toBeDisabled();
  });
});
