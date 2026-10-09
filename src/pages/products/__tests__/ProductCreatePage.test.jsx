import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProductCreatePage from '../ProductCreatePage';
import { jsonOk, mockFetch } from '@/test/apiHarness';
import { renderWithProviders } from '@/test/renderWithProviders';

const DRAFT_KEY = 'product-create-draft';
const CODE = '2110000001360';

const seedDraft = (extra = {}) =>
  localStorage.setItem(
    DRAFT_KEY,
    JSON.stringify({
      name: 'Футболка Basic белая M',
      sku: 'TSH-01',
      warehouse: 3,
      selling_price: '1450',
      ...extra,
    })
  );

// agent: 'ok' | 'down' | '503' — как отвечает агент печати на кассе
const respond = ({ agent = 'ok', generate = 'ok', create = 'ok', createBody, codes = [CODE] } = {}) => {
  let generated = 0;

  return mockFetch(async (request) => {
    const url = new URL(request.url);

    if (url.port === '9101') {
      if (agent === 'down') throw new TypeError('Failed to fetch');
      if (agent === '503') return jsonOk({ error: 'Принтер этикеток не настроен' }, 503);
      return jsonOk({ ok: true, barcode_drawn: true });
    }

    const { pathname } = url;
    if (pathname === '/products/generate-barcode/') {
      const code = codes[Math.min(generated, codes.length - 1)];
      generated += 1;
      return generate === 'ok' ? jsonOk({ barcode: code }) : jsonOk({ detail: 'Закончились коды' }, 400);
    }
    if (pathname === '/products/' && request.method === 'POST') {
      return create === 'ok'
        ? jsonOk({ id: 77, name: 'Футболка Basic белая M', selling_price: '1450.00', barcode: CODE }, 201)
        : jsonOk(createBody, 400);
    }
    if (pathname === '/warehouses/') return jsonOk({ results: [{ id: 3, name: 'Основной' }] });
    return jsonOk({ results: [] });
  });
};

const renderPage = () =>
  renderWithProviders(<ProductCreatePage />, {
    role: 'manager',
    route: '/products/create',
    routes: [{ path: '/products', element: <div>Список товаров</div> }],
  });

const switchToGenerate = async (user) => {
  await user.click(await screen.findByText('Создать штрихкод'));
  return screen.findByText(CODE);
};

const callsTo = (calls, predicate) => calls.filter(predicate);
const labelCalls = (calls) => callsTo(calls, (call) => call.url.port === '9101');
const createCalls = (calls) =>
  callsTo(calls, (call) => call.pathname === '/products/' && call.method === 'POST');

describe('Создание товара — штрихкод', () => {
  beforeEach(() => localStorage.clear());

  afterEach(() => vi.unstubAllGlobals());

  it('по умолчанию режим «Есть штрихкод»: поле для сканера, единица «шт»', async () => {
    respond();
    renderPage();

    expect(await screen.findByPlaceholderText('Сканируйте штрихкод')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Есть штрихкод/ })).toBeChecked();
    expect(screen.queryByText('Напечатать этикетки после создания')).not.toBeInTheDocument();
    expect(screen.getByText('шт')).toBeInTheDocument();
  });

  it('«Создать штрихкод»: просит код у сервера и показывает его', async () => {
    const { calls } = respond();
    renderPage();
    const user = userEvent.setup();

    await switchToGenerate(user);

    expect(callsTo(calls, (call) => call.pathname === '/products/generate-barcode/')).toHaveLength(1);
    expect(screen.queryByPlaceholderText('Сканируйте штрихкод')).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Напечатать этикетки после создания/ })).toBeChecked();
    expect(screen.getByRole('button', { name: /Создать и напечатать/ })).toBeInTheDocument();
  });

  it('число этикеток следует за «Сколько пришло», пока кассир не поправил его сам', async () => {
    respond();
    renderPage();
    const user = userEvent.setup();
    await switchToGenerate(user);

    fireEvent.change(screen.getByLabelText('Сколько пришло'), { target: { value: '5' } });
    await waitFor(() => expect(screen.getByLabelText('Сколько этикеток').value).toBe('5'));

    const labels = screen.getByLabelText('Сколько этикеток');
    await user.clear(labels);
    await user.type(labels, '2');
    fireEvent.change(screen.getByLabelText('Сколько пришло'), { target: { value: '9' } });

    await waitFor(() => expect(screen.getByLabelText('Сколько этикеток').value).toBe('2'));
  });

  it('создание: товар сохраняется с созданным штрихкодом, затем печатаются этикетки на пришедшее количество', async () => {
    seedDraft({ initial_quantity: '4' });
    const { calls } = respond();
    renderPage();
    const user = userEvent.setup();
    await switchToGenerate(user);

    await user.click(screen.getByRole('button', { name: /Создать и напечатать/ }));

    expect(await screen.findByText('Список товаров')).toBeInTheDocument();
    const [created] = createCalls(calls);
    expect(created.body).toMatchObject({ name: 'Футболка Basic белая M', barcode: CODE, unit: 'pcs', initial_quantity: '4' });
    const [label] = labelCalls(calls);
    expect(label.pathname).toBe('/label');
    expect(label.body).toEqual({ name: 'Футболка Basic белая M', price: '1450.00', barcode: CODE, copies: 4 });
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it('галочка печати снята: товар создаётся, агент не вызывается', async () => {
    seedDraft();
    const { calls } = respond();
    renderPage();
    const user = userEvent.setup();
    await switchToGenerate(user);

    await user.click(screen.getByRole('checkbox', { name: /Напечатать этикетки после создания/ }));
    await user.click(screen.getByRole('button', { name: 'Создать товар' }));

    expect(await screen.findByText('Список товаров')).toBeInTheDocument();
    expect(createCalls(calls)).toHaveLength(1);
    expect(labelCalls(calls)).toHaveLength(0);
  });

  it('агент не запущен: товар всё равно создан, кассир видит предупреждение', async () => {
    seedDraft();
    const { calls } = respond({ agent: 'down' });
    renderPage();
    const user = userEvent.setup();
    await switchToGenerate(user);

    await user.click(screen.getByRole('button', { name: /Создать и напечатать/ }));

    expect(await screen.findByText('Список товаров')).toBeInTheDocument();
    expect(createCalls(calls)).toHaveLength(1);
    expect(await screen.findByText(/Агент печати не запущен — этикетки не напечатаны/)).toBeInTheDocument();
  });

  it('в агенте нет принтера этикеток (503): понятное предупреждение, товар создан', async () => {
    seedDraft();
    respond({ agent: '503' });
    renderPage();
    const user = userEvent.setup();
    await switchToGenerate(user);

    await user.click(screen.getByRole('button', { name: /Создать и напечатать/ }));

    expect(await screen.findByText('Список товаров')).toBeInTheDocument();
    expect(await screen.findByText(/не настроен принтер этикеток/)).toBeInTheDocument();
  });

  it('сервер не смог создать товар (штрихкод уже занят): страница остаётся, этикетки не печатаются', async () => {
    seedDraft();
    const { calls } = respond({
      create: 'error',
      createBody: { barcode: ['Этот штрихкод уже у товара «Платье красное».'] },
    });
    renderPage();
    const user = userEvent.setup();
    await switchToGenerate(user);

    await user.click(screen.getByRole('button', { name: /Создать и напечатать/ }));

    expect(await screen.findByText('Этот штрихкод уже у товара «Платье красное».')).toBeInTheDocument();
    expect(screen.queryByText('Список товаров')).not.toBeInTheDocument();
    expect(labelCalls(calls)).toHaveLength(0);
  });

  it('сервер не выдал штрихкод: режим возвращается к сканированию с сообщением', async () => {
    respond({ generate: 'error' });
    renderPage();
    const user = userEvent.setup();

    await user.click(await screen.findByText('Создать штрихкод'));

    expect(await screen.findByText('Закончились коды')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('radio', { name: /Есть штрихкод/ })).toBeChecked());
    expect(screen.getByPlaceholderText('Сканируйте штрихкод')).toBeInTheDocument();
  });

  it('возврат к «Есть штрихкод» убирает созданный код и печать', async () => {
    seedDraft();
    const { calls } = respond();
    renderPage();
    const user = userEvent.setup();
    await switchToGenerate(user);

    await user.click(screen.getByText('Есть штрихкод'));

    const input = await screen.findByPlaceholderText('Сканируйте штрихкод');
    expect(input.value).toBe('');
    await user.click(screen.getByRole('button', { name: 'Создать товар' }));
    await screen.findByText('Список товаров');
    expect(createCalls(calls)[0].body.barcode).toBe('');
    expect(labelCalls(calls)).toHaveLength(0);
  });

  it('«Проверить код»: код всё ещё свободен — кассир видит подтверждение, код не меняется', async () => {
    const { calls } = respond();
    renderPage();
    const user = userEvent.setup();
    await switchToGenerate(user);

    await user.click(screen.getByRole('button', { name: /Проверить код/ }));

    expect(await screen.findByText('Код свободен — его можно использовать')).toBeInTheDocument();
    expect(screen.getByText(CODE)).toBeInTheDocument();
    expect(callsTo(calls, (call) => call.pathname === '/products/generate-barcode/')).toHaveLength(2);
  });

  it('«Проверить код»: прежний код заняли — выдаётся новый и показывается на экране', async () => {
    respond({ codes: [CODE, '2110000000028'] });
    renderPage();
    const user = userEvent.setup();
    await switchToGenerate(user);

    await user.click(screen.getByRole('button', { name: /Проверить код/ }));

    expect(await screen.findByText(/Прежний код уже занят, выдан новый: 2110000000028/)).toBeInTheDocument();
    expect(screen.getByText('2110000000028')).toBeInTheDocument();
    expect(screen.queryByText(CODE)).not.toBeInTheDocument();
  });

  it('«Проверить код»: сервер недоступен — понятная ошибка, прежний код остаётся', async () => {
    let requests = 0;
    mockFetch(async (request) => {
      const { pathname } = new URL(request.url);
      if (pathname === '/products/generate-barcode/') {
        requests += 1;
        return requests === 1 ? jsonOk({ barcode: CODE }) : jsonOk({ detail: 'Сервер занят' }, 500);
      }
      return jsonOk({ results: [] });
    });
    renderPage();
    const user = userEvent.setup();
    await switchToGenerate(user);

    await user.click(screen.getByRole('button', { name: /Проверить код/ }));

    expect(await screen.findByText('Сервер занят')).toBeInTheDocument();
    expect(screen.getByText(CODE)).toBeInTheDocument();
  });

  it('обычный товар со сканированием: агент печати вообще не участвует', async () => {
    seedDraft({ barcode: '4600000000017' });
    const { calls } = respond();
    renderPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Создать товар' }));

    expect(await screen.findByText('Список товаров')).toBeInTheDocument();
    expect(createCalls(calls)[0].body.barcode).toBe('4600000000017');
    expect(labelCalls(calls)).toHaveLength(0);
  });

  it('у полей формы есть подписи (не только подсказки внутри поля)', async () => {
    respond();
    renderPage();

    for (const label of ['Название', 'Артикул', 'Склад', 'Сколько пришло', 'Цена продажи', 'Цена закупки']) {
      expect(await screen.findByLabelText(label)).toBeInTheDocument();
    }
  });
});
