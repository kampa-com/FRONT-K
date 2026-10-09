import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import DesktopAppPage from '../DesktopAppPage';
import { renderWithProviders } from '@/test/renderWithProviders';
import { formatFileSize, parseLatestYml } from '@/utils/desktopApp';

const LATEST_YML = `version: 1.0.3
files:
  - url: KAMPA-Setup-1.0.3.exe
    sha512: abc==
    size: 111824628
path: KAMPA-Setup-1.0.3.exe
sha512: abc==
releaseDate: '2026-10-09T15:04:00.000Z'
`;

const stubLatest = (body, status = 200) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(body, { status, headers: { 'Content-Type': 'text/yaml' } }))
  );

const renderPage = () => renderWithProviders(<DesktopAppPage />, { role: 'cashier', route: '/app' });

describe('latest.yml', () => {
  it('читает версию, размер и дату выпуска', () => {
    expect(parseLatestYml(LATEST_YML)).toEqual({
      version: '1.0.3',
      size: 111824628,
      releaseDate: '2026-10-09T15:04:00.000Z',
    });
  });

  it('вместо latest.yml пришла страница сайта — версии нет', () => {
    expect(parseLatestYml('<!doctype html><html></html>')).toBeNull();
  });

  it('размер в мегабайтах', () => {
    expect(formatFileSize(111824628)).toBe('107 МБ');
    expect(formatFileSize(null)).toBe('');
  });
});

describe('Страница «КАМПА для Windows»', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete window.kampaDesktop;
  });

  it('кнопка скачивания ведёт на установщик, рядом версия и размер', async () => {
    stubLatest(LATEST_YML);
    renderPage();

    const link = screen.getByRole('link', { name: /Скачать для Windows/ });
    expect(link).toHaveAttribute('href', '/download/KAMPA-Setup.exe');
    expect(await screen.findByText(/Версия 1\.0\.3 · 107 МБ · 09\.10\.2026/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Как установить' })).toBeInTheDocument();
  });

  it('версию узнать не удалось — кнопка всё равно есть, понятное сообщение', async () => {
    stubLatest('not found', 404);
    renderPage();

    expect(await screen.findByText(/Не удалось узнать версию — скачать всё равно можно/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Скачать для Windows/ })).toBeInTheDocument();
  });

  it('внутри приложения кнопки скачивания нет — «вы уже в приложении»', () => {
    stubLatest(LATEST_YML);
    window.kampaDesktop = { isDesktop: true };
    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent('Вы уже работаете в приложении');
    expect(screen.queryByRole('link', { name: /Скачать для Windows/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Как установить' })).not.toBeInTheDocument();
  });
});
