import { describe, expect, it } from 'vitest';
import { getCreateActions, getNavRole, getSections, searchNavigation } from '../navigation';

const menu = (role) => getSections(role).map((section) => section.label);

describe('Меню по ролям', () => {
  it.each([
    ['company_admin', ['Главная', 'Касса', 'Продажи', 'Закупки', 'Товары', 'Клиенты', 'Деньги', 'Отчёты', 'Настройки']],
    ['cashier', ['Главная', 'Касса', 'Продажи', 'Товары', 'Приложение для ПК']],
    ['warehouse_worker', ['Главная', 'На выгрузку', 'Приёмка', 'Товары', 'Приложение для ПК']],
    ['accountant', ['Главная', 'Товары', 'Клиенты', 'Деньги', 'Отчёты', 'Приложение для ПК']],
    ['agent', ['Главная', 'Продажи', 'Товары', 'Клиенты']],
    ['driver', ['Главная', 'Доставки']],
    ['super_admin', ['Главная', 'Клиенты сервиса', 'Ошибки системы', 'Настройки']],
  ])('%s', (role, expected) => {
    expect(menu(role)).toEqual(expected);
  });

  it('super_admin со своей компанией видит и магазин, и панель владельца', () => {
    expect(getNavRole({ role: 'super_admin' })).toBe('super_admin');
    expect(getNavRole({ role: 'agent', company: 1 })).toBe('agent');
    const role = getNavRole({ role: 'super_admin', company: 1 });
    expect(menu(role)).toEqual(expect.arrayContaining(['Клиенты сервиса', ...menu('company_admin')]));
    expect(getCreateActions(role)).toEqual(getCreateActions('company_admin'));
  });

  it('кнопка «Создать» не предлагает роли чужих действий', () => {
    const labels = (role) => getCreateActions(role).map((action) => action.label);
    const store = ['Пробить чек', 'Новая продажа', 'Новая закупка', 'Новый товар', 'Новый клиент'];
    expect(labels('company_admin')).toEqual([...store, 'Новый сотрудник']);
    // Менеджеру сервер создавать сотрудников не разрешает.
    expect(labels('manager')).toEqual(store);
    expect(labels('cashier')).toEqual(['Пробить чек']);
    expect(labels('agent')).toEqual(['Новая продажа']);
    expect(labels('driver')).toEqual([]);
    expect(labels('super_admin')).toEqual([]);
  });
});

describe('Поиск по программе', () => {
  const first = (query, role = 'company_admin') => searchNavigation(role, query)[0]?.to;

  it.each([
    ['долг', '/reports/debts'],
    ['взаиморасчеты', '/reports/debts'],
    ['пользователи', '/users'],
    ['ПЛАТЕЖИ', '/finance/payments'],
    ['новый товар', '/products/create'],
    ['сколько осталось', '/reports/stock'],
  ])('«%s» → %s', (query, to) => {
    expect(first(query)).toBe(to);
  });

  it('не находит разделы, закрытые для роли', () => {
    expect(searchNavigation('cashier', 'зарплаты')).toEqual([]);
  });
});
