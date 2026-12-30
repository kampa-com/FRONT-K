import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { getMobileSections, getSections } from '@/navigation/navigation';
import { renderWithProviders } from '@/test/renderWithProviders';
import MobileNav from '../MobileNav';

const labels = (sections) => sections.map(({ label }) => label);

describe('MobileNav', () => {
  it('администратору — четыре главных раздела, остальное в «Ещё»', () => {
    const { main, more } = getMobileSections('company_admin');
    expect(labels(main)).toEqual(['Главная', 'Касса', 'Продажи', 'Товары']);
    expect(labels(more)).toEqual(['Закупки', 'Клиенты', 'Деньги', 'Отчёты', 'Настройки']);
  });

  it.each(['super_admin', 'company_admin', 'manager', 'accountant', 'cashier', 'agent', 'driver', 'warehouse_worker'])(
    'роль %s: ни один раздел не потерян',
    (role) => {
      const { main, more } = getMobileSections(role);
      expect([...labels(main), ...labels(more)].sort()).toEqual(labels(getSections(role)).sort());
    }
  );

  it('подсвечивает один раздел', () => {
    renderWithProviders(<MobileNav />, { route: '/sales/returns' });
    const current = document.querySelectorAll('[aria-current="page"]');
    expect([...current].map((node) => node.textContent)).toEqual(['Продажи']);
  });

  it('лист «Ещё»: остальные разделы, тема и выход', async () => {
    const user = userEvent.setup();
    const { store } = renderWithProviders(<MobileNav />, { routes: [{ path: '/login', element: <p>Вход</p> }] });

    await user.click(screen.getByRole('button', { name: 'Ещё' }));
    const sheet = within(await screen.findByRole('dialog'));
    expect(sheet.getByRole('link', { name: 'Деньги' })).toHaveAttribute('href', '/finance');

    await user.click(sheet.getByRole('button', { name: 'Тёмная тема' }));
    expect(store.getState().ui.theme).toBe('dark');

    await user.click(sheet.getByRole('button', { name: 'Выйти' }));
    expect(await screen.findByText('Вход')).toBeInTheDocument();
    expect(store.getState().auth.isAuthenticated).toBe(false);
  });
});
