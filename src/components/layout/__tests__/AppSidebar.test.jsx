import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import AppSidebar from '../AppSidebar';
import SectionTabs from '../SectionTabs';
import { renderWithProviders } from '@/test/renderWithProviders';

const renderNavigation = (route, role = 'company_admin') =>
  renderWithProviders(
    <>
      <AppSidebar collapsed={false} />
      <SectionTabs />
    </>,
    { route, role }
  );

const activeLabels = () =>
  [...document.querySelectorAll('[aria-current="page"]')].map((node) => node.textContent.trim());

describe('Меню и вкладки — подсветка', () => {
  // Адрес вложенной страницы начинается с адреса раздела, поэтому раньше
  // подсвечивались сразу два пункта. Теперь: один раздел и одна вкладка.
  it.each([
    ['/sales', 'Продажи', 'Все продажи'],
    ['/sales/returns', 'Продажи', 'Возвраты от клиентов'],
    ['/purchases/deliveries', 'Закупки', 'Доставки'],
    ['/purchases/receiving', 'Закупки', 'Приёмка'],
    ['/purchases/supplier-returns', 'Закупки', 'Возвраты поставщику'],
    ['/finance/payments', 'Деньги', 'Платежи'],
    ['/finance/cashboxes', 'Деньги', 'Кассы и счета'],
    ['/finance/salaries', 'Деньги', 'Зарплаты'],
    // Адрес начинается с /reports, но страницы живут в других разделах.
    ['/reports/debts', 'Деньги', 'Долги'],
    ['/reports/stock', 'Товары', 'Остатки'],
    ['/users', 'Настройки', 'Сотрудники'],
  ])('%s — «%s» → «%s»', (route, section, tab) => {
    renderNavigation(route);
    expect(activeLabels()).toEqual([section, tab]);
  });

  it('в карточке документа раздел подсвечен, а вкладок нет', () => {
    renderNavigation('/sales/edit/3');
    expect(activeLabels()).toEqual(['Продажи']);
  });

  it('раздел из одной страницы обходится без вкладок', () => {
    renderNavigation('/cashier');
    expect(activeLabels()).toEqual(['Касса']);
  });
});

describe('AppSidebar — «Приложение для ПК»', () => {
  const appLink = () => document.querySelector('aside a[href="/app"]');

  it.each(['cashier', 'warehouse_worker'])('виден роли %s в меню', (role) => {
    renderNavigation('/', role);
    expect(appLink()).toHaveTextContent('Приложение для ПК');
  });

  it('у администратора лежит во вкладках «Настроек»', () => {
    renderNavigation('/settings');
    expect(screen.getByRole('link', { name: 'Приложение для ПК' })).toHaveAttribute('href', '/app');
  });

  it('внутри самого приложения пункт скрыт', () => {
    window.kampaDesktop = { isDesktop: true };
    try {
      renderNavigation('/', 'cashier');
      expect(appLink()).toBeNull();
    } finally {
      delete window.kampaDesktop;
    }
  });
});
