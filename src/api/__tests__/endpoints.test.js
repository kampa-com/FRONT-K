import { describe, expect, it } from 'vitest';
import { apiSlice } from '@api/apiSlice';
import { runEndpointCases } from '@/test/apiHarness';

import { CASES as authApi } from './cases/authApi.cases';
import { CASES as companyApi } from './cases/companyApi.cases';
import { CASES as counterpartyApi } from './cases/counterpartyApi.cases';
import { CASES as customerApi } from './cases/customerApi.cases';
import { CASES as financeApi } from './cases/financeApi.cases';
import { CASES as productApi } from './cases/productApi.cases';
import { CASES as purchaseApi } from './cases/purchaseApi.cases';
import { CASES as reportApi } from './cases/reportApi.cases';
import { CASES as saleApi } from './cases/saleApi.cases';
import { CASES as saleReturnApi } from './cases/saleReturnApi.cases';
import { CASES as supplierApi } from './cases/supplierApi.cases';
import { CASES as supplierReturnApi } from './cases/supplierReturnApi.cases';
import { CASES as systemErrorApi } from './cases/systemErrorApi.cases';
import { CASES as tenantApi } from './cases/tenantApi.cases';
import { CASES as userApi } from './cases/userApi.cases';
import { CASES as warehouseApi } from './cases/warehouseApi.cases';

const MODULES = {
  authApi,
  companyApi,
  counterpartyApi,
  customerApi,
  financeApi,
  productApi,
  purchaseApi,
  reportApi,
  saleApi,
  saleReturnApi,
  supplierApi,
  supplierReturnApi,
  systemErrorApi,
  tenantApi,
  userApi,
  warehouseApi,
};

// Каждый эндпоинт: реально отправленный HTTP-запрос сверяется с ожидаемым
// методом, путём, query и телом. Ошибка в url/методе ловится здесь, а не в проде.
Object.entries(MODULES).forEach(([moduleName, cases]) => {
  describe(moduleName, () => {
    runEndpointCases(cases);
  });
});

describe('покрытие эндпоинтов', () => {
  const registered = Object.keys(apiSlice.endpoints).sort();
  const covered = [...new Set(Object.values(MODULES).flat().map((item) => item.name))].sort();

  it('каждый зарегистрированный эндпоинт покрыт тестом', () => {
    const missing = registered.filter((name) => !covered.includes(name));
    expect(missing, `Без тестов остались эндпоинты: ${missing.join(', ')}`).toEqual([]);
  });

  it('в тестах нет ссылок на несуществующие эндпоинты', () => {
    const unknown = covered.filter((name) => !registered.includes(name));
    expect(unknown, `Тесты ссылаются на неизвестные эндпоинты: ${unknown.join(', ')}`).toEqual([]);
  });

  it('покрыты все эндпоинты приложения', () => {
    expect(registered).toHaveLength(200);
    expect(covered).toHaveLength(registered.length);
  });
});
