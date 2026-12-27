import { describe, expect, it } from 'vitest';
import { getRows, getTotal, normalizePaginated } from '@utils/apiList';
import { getApiErrorMessages } from '@utils/apiError';
import { getEffectiveProductPrice, getProductPrice } from '@utils/pricing';
import { createStockMap, getProductStock, isLowStock, resolveStockFromMap } from '@utils/productStock';
import {
  getPackageUnitPrice,
  getPurchaseItemBaseQuantity,
  getSaleItemBaseQuantity,
} from '@utils/productPackages';
import { formatCurrency, formatPhone, truncateText } from '@utils/formatters';
import { validateEmail, validateINN, validatePassword, validatePhone } from '@utils/validators';

describe('apiList — разбор ответов DRF', () => {
  it('достаёт строки из пагинированного ответа и из массива', () => {
    expect(getRows({ count: 2, results: [{ id: 1 }, { id: 2 }] })).toHaveLength(2);
    expect(getRows([{ id: 1 }])).toHaveLength(1);
  });

  it('не падает на пустом/битом ответе', () => {
    expect(getRows(undefined)).toEqual([]);
    expect(getRows(null)).toEqual([]);
    expect(getRows({})).toEqual([]);
    expect(getTotal(undefined)).toBe(0);
    expect(getTotal({ count: '15' })).toBe(15);
    expect(getTotal([{ id: 1 }, { id: 2 }])).toBe(2);
  });

  it('normalizePaginated отдаёт признаки соседних страниц', () => {
    expect(normalizePaginated({ count: 40, results: [{ id: 1 }], next: 'url', previous: null })).toEqual({
      rows: [{ id: 1 }],
      total: 40,
      hasNext: true,
      hasPrev: false,
    });
  });
});

describe('apiError — сообщения об ошибках API', () => {
  it('разбирает ошибки валидации DRF (400)', () => {
    expect(getApiErrorMessages({ status: 400, data: { email: ['Уже занят'], phone: 'Неверный' } })).toEqual([
      'Уже занят',
      'Неверный',
    ]);
  });

  it('ограничивает список пятью сообщениями', () => {
    const data = Object.fromEntries(
      Array.from({ length: 9 }, (unused, index) => [`field${index}`, [`Ошибка ${index}`]])
    );
    expect(getApiErrorMessages({ status: 400, data })).toHaveLength(5);
  });

  it('не показывает HTML-страницу 500 как текст ошибки', () => {
    expect(getApiErrorMessages({ status: 500, data: '<!doctype html><h1>Server Error</h1>' })).toEqual([
      'Ошибка сервера. Попробуйте позже или обратитесь к администратору.',
    ]);
  });

  it('показывает обычную строку от сервера', () => {
    expect(getApiErrorMessages({ status: 403, data: 'Доступ запрещён' })).toEqual(['Доступ запрещён']);
  });

  it('даёт запасной текст при сетевой ошибке', () => {
    expect(getApiErrorMessages({ status: 'FETCH_ERROR' }, 'Нет связи')).toEqual(['Нет связи']);
    expect(getApiErrorMessages(undefined)).toEqual(['Произошла ошибка']);
  });
});

describe('pricing — типы цен', () => {
  const product = {
    selling_price: '100.00',
    regional_price: '90.00',
    vip_price: '80.00',
  };

  it('отдаёт цену по типу', () => {
    expect(getProductPrice(product, 'standard')).toBe('100.00');
    expect(getProductPrice(product, 'regional')).toBe('90.00');
    expect(getProductPrice(product, 'vip')).toBe('80.00');
  });

  it('падает обратно на стандартную цену и на ноль', () => {
    expect(getProductPrice({ selling_price: '100.00' }, 'vip')).toBe('100.00');
    expect(getProductPrice(null)).toBe('0.00');
  });

  it('effective_price от бэкенда имеет приоритет', () => {
    expect(getEffectiveProductPrice({ ...product, effective_price: '75.00' })).toBe('75.00');
    expect(getEffectiveProductPrice({ ...product, effective_price_type: 'vip' })).toBe('80.00');
    // Пустая строка не должна считаться ценой
    expect(getEffectiveProductPrice({ ...product, effective_price: '' })).toBe('100.00');
  });
});

describe('productStock — остатки товара', () => {
  it('находит остаток в любом из известных полей', () => {
    expect(getProductStock({ total_stock: '12' })).toBe(12);
    expect(getProductStock({ stock_quantity: 5 })).toBe(5);
    expect(getProductStock({ product: { available_stock: 7 } })).toBe(7);
    expect(getProductStock({ name: 'без остатка' })).toBeNull();
    expect(getProductStock(null)).toBeNull();
  });

  it('определяет низкий остаток', () => {
    expect(isLowStock(99)).toBe(true);
    expect(isLowStock(100)).toBe(false);
    expect(isLowStock(null)).toBe(false);
  });

  it('сопоставляет остатки по id, sku и названию', () => {
    const stockMap = createStockMap([
      { product: 11, product_sku: 'SKU-1', product_name: 'Вода', total_stock: 40 },
      { product: 12, product_name: 'Сок', total_stock: 5 },
    ]);

    expect(resolveStockFromMap(stockMap, { id: 11 })).toBe(40);
    expect(resolveStockFromMap(stockMap, { sku: 'sku-1' })).toBe(40);
    expect(resolveStockFromMap(stockMap, { name: 'сок' })).toBe(5);
    // Неизвестный товар — падаем на собственные поля строки
    expect(resolveStockFromMap(stockMap, { id: 99, total_stock: 3 })).toBe(3);
  });
});

describe('productPackages — упаковки', () => {
  const product = {
    selling_price: '10.00',
    purchase_price: '6.00',
    packages: [{ id: 1, units_count: 12, selling_price: '108.00', purchase_price: '72.00' }],
  };

  it('считает цену за единицу внутри упаковки', () => {
    expect(getPackageUnitPrice(product, { package: 1 })).toBe(9);
    // Упаковки нет — берём штучную цену товара
    expect(getPackageUnitPrice(product, { package: 99 })).toBe(10);
  });

  it('переводит количество упаковок в штуки', () => {
    expect(getSaleItemBaseQuantity(product, { mode: 'package', package: 1, package_quantity: 2 })).toBe(24);
    expect(getSaleItemBaseQuantity(product, { mode: 'unit', quantity: 3 })).toBe(3);
    expect(getPurchaseItemBaseQuantity(product, { mode: 'package', package: 1, package_quantity: 5 })).toBe(60);
    // Битые данные не должны давать NaN
    expect(getSaleItemBaseQuantity(product, {})).toBe(0);
  });
});

describe('formatters и validators', () => {
  it('форматирует деньги, телефон и текст', () => {
    expect(formatCurrency(1234.5, 'KGS')).toBe('1 234,50 сом');
    expect(formatPhone('+996 700 11 22 33')).toBe('+996 700 11-22-33');
    expect(formatPhone('79001122233')).toBe('+7 900 112-22-33');
    // Непонятный формат оставляем как есть, а не превращаем в мусор
    expect(formatPhone('12345')).toBe('12345');
    expect(truncateText('абвгде', 3)).toBe('абв...');
    expect(truncateText('абв', 3)).toBe('абв');
  });

  it('валидирует ввод', () => {
    expect(validateEmail('a@b.kg')).toBe(true);
    expect(validateEmail('a@b')).toBe(false);
    expect(validatePhone('+996 (700) 11-22-33')).toBe(true);
    expect(validatePhone('телефон')).toBe(false);
    expect(validatePassword('12345')).toBe(false);
    expect(validatePassword('123456')).toBe(true);
    expect(validateINN('1234567890')).toBe(true);
    expect(validateINN('123')).toBe(false);
  });
});

describe('currencyLabel — подпись валюты на экране', () => {
  it('код KGS и пустое значение показываются как «сом», чужой код — как есть', async () => {
    const { currencyLabel } = await import('../formatters');
    expect(currencyLabel('KGS')).toBe('сом');
    expect(currencyLabel(undefined)).toBe('сом');
    expect(currencyLabel('USD')).toBe('USD');
  });
});
