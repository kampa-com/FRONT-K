import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import ProductImportModal from '../ProductImportModal';
import { jsonOk, makeFile, mockFetch } from '@/test/apiHarness';
import { renderWithProviders } from '@/test/renderWithProviders';

const REPORT = {
  dry_run: true,
  created: 171,
  products_with_stock: 120,
  negative_stock: 25,
  stock_total: '2450.00',
  updated: 0,
  skipped_existing: 0,
  skipped_placeholders: 26,
  categories_created: ['Футболки', 'Обувь'],
  renamed_duplicates: [{ line: 156, old: 'Кепка 750', new: 'Кепка 750 (0424)' }],
  zero_price: [{ line: 198, name: 'Универсальный продукт' }],
  errors: [],
};

const WAREHOUSES = [
  { id: 1, name: 'Основной' },
  { id: 2, name: 'Второй' },
];

const renderModal = (props = {}) =>
  renderWithProviders(
    <ProductImportModal open onClose={props.onClose || (() => {})} warehouses={props.warehouses || [WAREHOUSES[0]]} />
  );

const pickFile = (name = 'products.xlsx', size = 10) => {
  const input = document.querySelector('input[type="file"]');
  const file = makeFile('x'.repeat(size), name);
  fireEvent.change(input, { target: { files: [file] } });
  return file;
};

describe('ProductImportModal', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('кнопки заблокированы, пока файл не выбран', () => {
    renderModal();

    expect(screen.getByRole('button', { name: 'Проверить' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Загрузить' })).toBeDisabled();
  });

  it('«Проверить» отправляет dry_run и показывает отчёт', async () => {
    const { calls } = mockFetch(async () => jsonOk(REPORT));
    renderModal();
    pickFile();

    fireEvent.click(await screen.findByRole('button', { name: 'Проверить' }));

    expect(await screen.findByText('Проверка: ничего не записано')).toBeInTheDocument();
    const call = calls.find((item) => item.pathname === '/products/import/');
    expect(call.method).toBe('POST');
    expect(call.body).toMatchObject({ file: '[file:products.xlsx]', dry_run: 'true' });
    expect(call.body.warehouse).toBeUndefined();
    expect(screen.getByText('171')).toBeInTheDocument();
    expect(screen.getByText(/Футболки, Обувь/)).toBeInTheDocument();
    expect(screen.getByText('120')).toBeInTheDocument();
    expect(screen.getByText('25')).toBeInTheDocument();
    expect(screen.getByText(/продано больше, чем/)).toBeInTheDocument();
    expect(screen.getByText(/2\s450/)).toBeInTheDocument();
    expect(screen.getByText(/«Кепка 750» → «Кепка 750 \(0424\)»/)).toBeInTheDocument();
    expect(screen.getByText(/Универсальный продукт/)).toBeInTheDocument();
  });

  it('«Загрузить» отправляет без dry_run', async () => {
    const { calls } = mockFetch(async () => jsonOk({ ...REPORT, dry_run: false }));
    renderModal();
    pickFile();

    fireEvent.click(await screen.findByRole('button', { name: 'Загрузить' }));

    expect(await screen.findByText('Товары загружены')).toBeInTheDocument();
    const call = calls.find((item) => item.pathname === '/products/import/');
    expect(call.body.dry_run).toBeUndefined();
  });

  it('не принимает не-xlsx файл', async () => {
    const { calls } = mockFetch(async () => jsonOk(REPORT));
    renderModal();

    pickFile('prices.csv');

    await waitFor(() => expect(screen.getByRole('button', { name: 'Проверить' })).toBeDisabled());
    expect(calls.filter((item) => item.pathname === '/products/import/')).toHaveLength(0);
  });

  it('при нескольких складах без выбора склада отправка закрыта', async () => {
    renderModal({ warehouses: WAREHOUSES });
    pickFile();

    await waitFor(() => expect(screen.getByText('Склад для новых товаров')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Загрузить' })).toBeDisabled();
  });

  it('ошибка сервера показывается, а отчёт не рисуется', async () => {
    mockFetch(async () => jsonOk({ file: ['Поддерживается только формат .xlsx.'] }, 400));
    renderModal();
    pickFile();

    fireEvent.click(await screen.findByRole('button', { name: 'Загрузить' }));

    expect(await screen.findByText('Поддерживается только формат .xlsx.')).toBeInTheDocument();
    expect(screen.queryByText('Товары загружены')).not.toBeInTheDocument();
  });

  it('строки с ошибками выводятся в отчёте', async () => {
    mockFetch(async () =>
      jsonOk({ ...REPORT, errors: [{ line: 7, reason: 'нет названия товара' }] })
    );
    renderModal();
    pickFile();

    fireEvent.click(await screen.findByRole('button', { name: 'Проверить' }));

    expect(await screen.findByText(/строка 7: нет названия товара/)).toBeInTheDocument();
  });
});
