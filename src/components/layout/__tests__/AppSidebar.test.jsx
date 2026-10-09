import { describe, expect, it } from 'vitest';
import AppSidebar from '../AppSidebar';
import { renderWithProviders } from '@/test/renderWithProviders';

const renderSidebar = (route) =>
  renderWithProviders(<AppSidebar collapsed={false} />, { route, role: 'company_admin' });

const activeLabels = () =>
  [...document.querySelectorAll('[class*="active"]')]
    .map((node) => node.textContent.trim())
    .filter(Boolean);

describe('AppSidebar — подсветка активного пункта', () => {
  // Адрес вложенного раздела начинается с адреса «списка», поэтому раньше
  // подсвечивались сразу два пункта: сам раздел и первый пункт группы.
  it.each([
    ['/sales/returns', 'Возвраты'],
    ['/purchases/deliveries', 'Доставки'],
    ['/purchases/receiving', 'Приёмка'],
    ['/purchases/supplier-returns', 'Возвраты поставщику'],
    ['/finance/payments', 'Платежи'],
    ['/finance/cashboxes', 'Кассы и счета'],
    ['/finance/salaries', 'Зарплаты'],
  ])('%s — подсвечен только «%s»', (route, label) => {
    renderSidebar(route);

    const active = activeLabels();
    expect(active).toContain(label);
    expect(active.filter((text) => text !== label)).toEqual([]);
  });

  it('на самом списке подсвечен пункт списка', () => {
    renderSidebar('/purchases');
    expect(activeLabels()).toEqual(['Список закупок']);
  });

  it('карточка документа держит подсветку своего раздела', () => {
    renderSidebar('/finance/cashboxes/edit/3');
    expect(activeLabels()).toEqual(['Кассы и счета']);
  });

  it('«Главная» не подсвечивается на других страницах', () => {
    renderSidebar('/products');
    expect(activeLabels()).toEqual(['Товары']);
  });
});

describe('AppSidebar — «Приложение для ПК»', () => {
  const appLink = () => document.querySelector('a[href="/app"]');

  it.each(['cashier', 'company_admin', 'warehouse_worker'])('виден роли %s', (role) => {
    renderWithProviders(<AppSidebar collapsed={false} />, { route: '/', role });

    expect(appLink()).not.toBeNull();
    expect(appLink()).toHaveTextContent('Приложение для ПК');
  });

  it('внутри самого приложения пункт скрыт', () => {
    window.kampaDesktop = { isDesktop: true };
    try {
      renderWithProviders(<AppSidebar collapsed={false} />, { route: '/', role: 'cashier' });

      expect(appLink()).toBeNull();
    } finally {
      delete window.kampaDesktop;
    }
  });
});
