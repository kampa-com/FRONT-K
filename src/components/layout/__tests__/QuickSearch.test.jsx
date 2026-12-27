import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '@/test/renderWithProviders';
import QuickSearch from '../QuickSearch';

describe('QuickSearch', () => {
  it('открывается по Ctrl+K в русской раскладке и переходит по Enter', async () => {
    renderWithProviders(<QuickSearch />, {
      routes: [{ path: '/reports/debts', element: <div>страница долгов</div> }],
    });

    fireEvent.keyDown(window, { key: 'л', code: 'KeyK', ctrlKey: true });
    await userEvent.setup().type(await screen.findByLabelText('Поиск по программе'), 'долг{Enter}');

    expect(await screen.findByText('страница долгов')).toBeInTheDocument();
  });

  it('подсказывает, если ничего не нашлось', async () => {
    const user = userEvent.setup();
    renderWithProviders(<QuickSearch />);

    await user.click(screen.getByRole('button', { name: 'Найти раздел или действие' }));
    await user.type(await screen.findByLabelText('Поиск по программе'), 'ъъъ');

    expect(screen.getByText(/Такого раздела нет/)).toBeInTheDocument();
  });
});
