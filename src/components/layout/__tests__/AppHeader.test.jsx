import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

describe('«Создать» → «Новый сотрудник»', () => {
  afterEach(() => vi.unstubAllGlobals());

  const openForm = async (user) => {
    renderWithProviders(<AppHeader />, { role: 'company_admin' });
    await user.click(screen.getByRole('button', { name: 'Создать' }));
    await user.click(await screen.findByText('Новый сотрудник'));
    return screen.findByRole('dialog');
  };

  const fillForm = () => {
    const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    fill('Имя', 'Айбек');
    fill('Фамилия', 'Асанов');
    fill('Email', 'aibek@example.com');
    fill('Пароль', 'test-Pass-2026');
    fill('Подтвердите пароль', 'test-Pass-2026');
  };

  const json = (body, status) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  it('открывает окно, отправляет форму на сервер и закрывается', async () => {
    const user = userEvent.setup();
    const requests = [];
    vi.stubGlobal('fetch', async (request) => {
      requests.push({ url: request.url, method: request.method, body: await request.clone().json() });
      return json({ id: 5 }, 201);
    });

    await openForm(user);
    fillForm();
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0]).toMatchObject({
      url: expect.stringMatching(/\/users\/$/),
      method: 'POST',
      body: { first_name: 'Айбек', last_name: 'Асанов', email: 'aibek@example.com', role: 'manager' },
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('занятый email показывает под полем, окно и введённое остаются', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', async () => json({ email: ['Такой email уже занят.'] }, 400));

    await openForm(user);
    fillForm();
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));

    expect(await screen.findByText('Такой email уже занят.')).toBeInTheDocument();
    expect(screen.getByLabelText('Имя')).toHaveValue('Айбек');
  });

  it('клавиши из окна не доходят до горячих клавиш кассы', async () => {
    const user = userEvent.setup();
    const hotkey = vi.fn();
    window.addEventListener('keydown', hotkey);
    try {
      await openForm(user);
      fireEvent.keyDown(screen.getByLabelText('Имя'), { key: 'F9', keyCode: 120 });
      fireEvent.keyDown(screen.getByLabelText('Имя'), { key: 'Escape', keyCode: 27 });
      expect(hotkey).not.toHaveBeenCalled();
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    } finally {
      window.removeEventListener('keydown', hotkey);
    }
  });
});
