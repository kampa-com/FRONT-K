import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '@/test/renderWithProviders';
import AppHeader from '../AppHeader';

describe('AppHeader', () => {
  it('переключает тему и запоминает выбор', async () => {
    const user = userEvent.setup();
    const { store } = renderWithProviders(<AppHeader />);

    await user.click(screen.getByRole('button', { name: 'Включить тёмную тему' }));
    expect(store.getState().ui.theme).toBe('dark');
    expect(localStorage.getItem('theme')).toBe('dark');

    await user.click(screen.getByRole('button', { name: 'Включить светлую тему' }));
    expect(store.getState().ui.theme).toBe('light');
  });
});
