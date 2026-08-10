import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import FinanceOverviewPage from '../FinanceOverviewPage';
import { renderWithProviders } from '@/test/renderWithProviders';
import { jsonOk, mockFetch } from '@/test/apiHarness';
import { setViewportWidth } from '@/test/setup';

const CASHBOXES = {
  count: 2,
  results: [
    { id: 1, name: 'Основная касса', type: 'cash', currency: 'KGS', balance: '15000.00', is_active: true },
    { id: 2, name: 'Расчётный счёт', type: 'bank', currency: 'KGS', balance: '40000.00', is_active: true },
  ],
};

const TRANSACTIONS = {
  count: 3,
  results: [
    { id: 1, date: '2026-07-11', cashbox: 2, cashbox_name: 'Расчётный счёт', direction: 'out', amount: '5000', source_type: 'sale_expense', note: 'грузчики' },
    { id: 2, date: '2026-07-10', cashbox: 2, cashbox_name: 'Расчётный счёт', direction: 'in', amount: '25000', source_type: 'payment' },
    { id: 3, date: '2026-07-02', cashbox: 1, cashbox_name: 'Основная касса', direction: 'in', amount: '10000', source_type: 'payment' },
  ],
};

const PAYMENTS = {
  count: 2,
  results: [
    { id: 1, method: 'cash', direction: 'in', amount: '10000' },
    { id: 2, method: 'bank_transfer', direction: 'in', amount: '25000' },
  ],
};

const DEBTS = { receivables_total: '12000.00', payables_total: '3000.00' };

// Роутинг ответов по адресу — страница делает 5 параллельных запросов.
const financeResponder = (overrides = {}) => (request) => {
  const { pathname } = new URL(request.url);

  if (overrides[pathname]) return overrides[pathname];
  if (pathname === '/cashboxes/') return jsonOk(CASHBOXES);
  if (pathname === '/transactions/') return jsonOk(TRANSACTIONS);
  if (pathname === '/payments/') return jsonOk(PAYMENTS);
  if (pathname === '/expenses/') return jsonOk({ count: 1, results: [{ id: 1, amount: '250', method: 'cash' }] });
  if (pathname === '/reports/debts/') return jsonOk(DEBTS);

  return jsonOk({ results: [] });
};

const renderPage = (responder = financeResponder()) => {
  const harness = mockFetch(responder);
  const view = renderWithProviders(<FinanceOverviewPage />, { route: '/finance' });
  return { ...view, ...harness };
};

const money = (value) => new RegExp(value.replace(/ /g, '[\\s\u00a0]'));

describe('Финансовая сводка', () => {
  it('показывает индикатор загрузки до ответа сервера', async () => {
    let release;
    const pending = new Promise((resolve) => {
      release = () => resolve(jsonOk(CASHBOXES));
    });
    mockFetch(() => pending);
    const { container } = renderWithProviders(<FinanceOverviewPage />, { route: '/finance' });

    expect(container.querySelector('.ant-spin')).toBeInTheDocument();
    expect(screen.queryByText('Всего по кассам')).not.toBeInTheDocument();
    release();
  });

  it('считает остатки, нал/безнал и чистый поток', async () => {
    renderPage();

    expect(await screen.findByText('Остаток на конец периода')).toBeInTheDocument();
    // 15000 + 40000
    expect(screen.getAllByText(money('55 000 KGS')).length).toBeGreaterThan(0);
    // Наличные: 15000, безнал: 40000
    expect(screen.getAllByText(money('15 000 KGS')).length).toBeGreaterThan(0);
    expect(screen.getAllByText(money('40 000 KGS')).length).toBeGreaterThan(0);
    // Приход 35000 / расход 5000 → чистый поток +30000
    expect(screen.getAllByText(money(String.raw`\+30 000 KGS`)).length).toBeGreaterThan(0);
    // Долги из отчёта взаиморасчётов
    expect(screen.getAllByText(money('12 000 KGS')).length).toBeGreaterThan(0);
  });

  it('строит отчёт об остатках с подытогами по группам', async () => {
    renderPage();

    expect(await screen.findByText('Итого · Наличные')).toBeInTheDocument();
    expect(screen.getByText('Итого · Безналичные')).toBeInTheDocument();
    expect(screen.getByText('Всего по кассам')).toBeInTheDocument();

    const cashRow = screen.getAllByText('Основная касса').map((node) => node.closest('tr')).find((row) => row?.querySelectorAll('td').length === 9);
    // начало 5000 → приход 10000 → конец 15000
    const cells = [...cashRow.querySelectorAll('td')].map((cell) => cell.textContent.replace(/\u00a0/g, ' '));
    // начало | приход | расход | изменение | конец
    expect(cells.slice(3, 8)).toEqual(['5 000 KGS', '10 000 KGS', '0 KGS', '+10 000 KGS', '15 000 KGS']);
  });

  it('показывает разрезы по способам оплаты и источникам', async () => {
    renderPage();

    expect(await screen.findByText('Банковский перевод')).toBeInTheDocument();
    expect(screen.getAllByText('Наличные').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Платежи по документам').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Расходы по продажам').length).toBeGreaterThan(0);
    // Последние операции
    expect(screen.getByText('грузчики')).toBeInTheDocument();
  });

  it('смена периода перезапрашивает данные с новыми датами', async () => {
    // Дату фиксируем: в первую неделю месяца «7 дней» совпадает с «текущим
    // месяцем», параметры запроса не меняются и RTK отдаёт кеш — тест падал бы
    // в зависимости от числа календаря.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-07-15T10:00:00'));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    try {
      const { calls } = renderPage();
      await screen.findByText('Остаток на конец периода');
      const before = calls.length;

      await user.click(screen.getByText('7 дней'));

      await waitFor(() => expect(calls.length).toBeGreaterThan(before));
      const last = calls.filter((call) => call.pathname === '/transactions/').at(-1);
      expect(last.query.date_from).toBe('2026-07-09');
      expect(last.query.date_to).toBe('2026-07-15');
      expect(last.query.page_size).toBe('1000');
    } finally {
      vi.useRealTimers();
    }
  });

  it('пустые данные: отчёт предлагает завести кассу', async () => {
    const empty = jsonOk({ count: 0, results: [] });
    renderPage(financeResponder({ '/cashboxes/': empty, '/transactions/': empty, '/payments/': empty, '/expenses/': empty }));

    expect(await screen.findByText('Кассы ещё не заведены')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /добавить кассу/i })).toBeInTheDocument();
    expect(screen.getByText('За выбранный период движений по кассам не было')).toBeInTheDocument();
    expect(screen.getByText('Платежей за период не было')).toBeInTheDocument();
  });

  it('ошибка API (500): показывает алерт и не роняет страницу', async () => {
    renderPage(financeResponder({ '/transactions/': jsonOk({ detail: 'server error' }, 500) }));

    expect(await screen.findByText('Не удалось загрузить финансовые данные')).toBeInTheDocument();
    // Карточки остатков остаются доступны — падает только часть данных
    expect(screen.getByText('Остаток на конец периода')).toBeInTheDocument();
  });

  it('предупреждает, когда движений больше, чем влезло в выборку', async () => {
    renderPage(financeResponder({ '/transactions/': jsonOk({ count: 5000, results: TRANSACTIONS.results }) }));

    expect(await screen.findByText('Показана часть движений')).toBeInTheDocument();
  });

  it('предупреждает о нескольких валютах', async () => {
    renderPage(
      financeResponder({
        '/cashboxes/': jsonOk({
          count: 2,
          results: [
            ...CASHBOXES.results,
            { id: 3, name: 'Валютный счёт', type: 'bank', currency: 'USD', balance: '100' },
          ],
        }),
      })
    );

    expect(await screen.findByText('В кассах используется несколько валют')).toBeInTheDocument();
  });

  it('выгружает CSV с отчётом об остатках', async () => {
    // Подменяем только статические методы URL: полная замена глобала сломала бы new URL()
    const createObjectURL = vi.fn(() => 'blob:url');
    window.URL.createObjectURL = createObjectURL;
    window.URL.revokeObjectURL = vi.fn();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    renderPage();
    await screen.findByText('Всего по кассам');
    await userEvent.setup().click(screen.getByRole('button', { name: /выгрузить csv/i }));

    expect(createObjectURL).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
    const blob = createObjectURL.mock.calls[0][0];
    expect(blob.type).toContain('text/csv');
    // У jsdom-Blob нет .text() — читаем через FileReader
    const csv = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsText(blob);
    });
    expect(csv).toContain('Итого · Наличные');
  });

  it('мобильная версия: контент не уезжает по горизонтали', async () => {
    setViewportWidth(375);
    const { container } = renderPage();
    await screen.findByText('Всего по кассам');

    // Таблицы прокручиваются внутри своей обёртки, а не растягивают страницу
    container.querySelectorAll('table').forEach((table) => {
      expect(table.parentElement.className).toMatch(/wrapper/);
    });
    expect(container.querySelector('[class*="statsGrid"]')).toBeInTheDocument();
  });
});
