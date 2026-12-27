import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import CashierDeskPage from '../CashierDeskPage';
import { jsonOk, mockFetch } from '@/test/apiHarness';
import { renderWithProviders } from '@/test/renderWithProviders';

// Касса: одно поле «Скан или название товара».
const SHIFT = { id: 5, cashbox: 3, company: 7, status: 'open' };
const BY_CODE = { id: 11, name: 'Куртка', selling_price: '1200.00', total_stock: 10 };
const BY_NAME = { id: 12, name: 'Гречка 5 кг', selling_price: '2166.00', total_stock: 30 };

const respond = () =>
  mockFetch(async (request) => {
    const url = new URL(request.url);
    if (url.port === '9101') return jsonOk({ ok: true });
    const { pathname } = url;
    if (pathname.endsWith('/cash-shifts/current/')) return jsonOk(SHIFT);
    if (pathname.endsWith('/products/by-barcode/')) return jsonOk(BY_CODE);
    if (pathname.endsWith('/products/') && url.searchParams.get('search')) {
      return jsonOk({ results: [BY_NAME], count: 1 });
    }
    if (pathname === '/sales/' && request.method === 'POST') {
      return jsonOk({ id: 901, number: 'R-901', total_amount: '1200.00' }, 201);
    }
    if (pathname.includes('/pay/')) return jsonOk({ detail: 'ok', receipt_text: 'ЧЕК' });
    return jsonOk({ results: [] });
  });

const field = () => screen.findByLabelText('Скан или название товара');

describe('Касса — поле «Скан или название товара»', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('когда смена загрузилась, курсор уже в поле — сканер пишет сразу туда', async () => {
    respond();
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    const input = await field();
    await waitFor(() => expect(document.activeElement).toBe(input));
  });

  it('цифры + Enter ищут товар по штрих-коду, по названию не ищут', async () => {
    const { calls } = respond();
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    const input = await field();

    fireEvent.change(input, { target: { value: '2110000001360' } });
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

    expect(await screen.findByText('Куртка')).toBeInTheDocument();
    expect(calls.some((call) => call.pathname.endsWith('/products/') && 'search' in (call.query || {}))).toBe(false);
  });

  it('по названию показывается список, выбор добавляет товар в чек', async () => {
    respond();
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    const input = await field();

    fireEvent.change(input, { target: { value: 'гре' } });
    fireEvent.click(await screen.findByText('Гречка 5 кг'));

    await waitFor(() => expect(screen.getByText('Чек · 1 поз.')).toBeInTheDocument());
    expect(input.value).toBe('');
  });

  it('Esc с текстом в поле очищает поле, а не весь чек', async () => {
    respond();
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    const input = await field();
    fireEvent.change(input, { target: { value: '2110000001360' } });
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });
    await screen.findByText('Куртка');

    fireEvent.change(input, { target: { value: 'мак' } });
    fireEvent.keyDown(window, { key: 'Escape' });

    await waitFor(() => expect(input.value).toBe(''));
    expect(screen.getByText('Куртка')).toBeInTheDocument();
  });

  it('дата чека — местная, а не по UTC', async () => {
    const { calls } = respond();
    renderWithProviders(<CashierDeskPage />, { role: 'cashier', route: '/cashier' });
    const input = await field();
    fireEvent.change(input, { target: { value: '2110000001360' } });
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });
    await screen.findByText('Куртка');

    fireEvent.keyDown(window, { key: 'F9' });

    await waitFor(() => expect(calls.find((call) => call.pathname === '/sales/')).toBeTruthy());
    const sale = calls.find((call) => call.pathname === '/sales/');
    const now = new Date();
    const local = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
    expect(sale.body.date).toBe(local);
  });
});
