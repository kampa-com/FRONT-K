import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import MainLayout from '@components/layout/MainLayout';
import { renderWithProviders } from './renderWithProviders';
import { setViewportWidth } from './setup';
import { jsonOk, mockFetch } from './apiHarness';

const walk = (dir) =>
  readdirSync(dir).flatMap((entry) => {
    const fullPath = join(dir, entry);
    return statSync(fullPath).isDirectory() ? walk(fullPath) : [fullPath];
  });

const styleFiles = walk('src').filter((file) => file.endsWith('.module.scss'));
const read = (file) => readFileSync(file, 'utf8');

describe('Адаптивность — разметка', () => {
  it('в index.html задан viewport', () => {
    const html = read('index.html');
    expect(html).toMatch(/<meta name="viewport" content="width=device-width, initial-scale=1/);
  });

  it('нет жёстких многоколоночных гридов без адаптации', () => {
    // repeat(3, 1fr) на мобильном вылезает за экран, если нет @media или auto-fit
    const broken = styleFiles.filter((file) => {
      const css = read(file);
      const hasRigidGrid = /grid-template-columns:\s*repeat\(\s*[2-9]/.test(css);
      const isAdaptive = /@media|auto-fit|auto-fill/.test(css);
      return hasRigidGrid && !isAdaptive;
    });

    expect(broken, `Гриды без адаптации: ${broken.join(', ')}`).toEqual([]);
  });

  it('таблицы прокручиваются внутри контейнера, а не растягивают страницу', () => {
    const pagesWithTables = walk('src/pages').filter(
      (file) => file.endsWith('.jsx') && /<table/.test(read(file))
    );
    expect(pagesWithTables.length).toBeGreaterThan(0);

    const unscrollable = pagesWithTables.filter((file) => {
      const source = read(file);
      const styleImport = /import styles from '([^']+\.module\.scss)'/.exec(source);
      if (!styleImport) return true;

      const stylePath = join(file, '..', styleImport[1]);
      return !/overflow-x:\s*auto/.test(read(stylePath));
    });

    expect(unscrollable, `Таблицы без горизонтальной прокрутки: ${unscrollable.join(', ')}`).toEqual([]);
  });

  it('html/body не создают контекст прокрутки — иначе ломается sticky', () => {
    const globalCss = read('src/assets/styles/global.scss');
    const htmlBodyBlock = /html,\s*body\s*\{[^}]*\}/.exec(globalCss)?.[0] || '';

    // overflow: hidden/auto/scroll на html или body отключает position: sticky
    // у шапки и сайдбара — они уезжают вверх при скролле страницы.
    expect(htmlBodyBlock).not.toMatch(/overflow(-x|-y)?:\s*(hidden|auto|scroll)/);

    const stickyLayout = [
      'src/components/layout/AppHeader.module.scss',
      'src/components/layout/AppSidebar.module.scss',
    ];
    stickyLayout.forEach((file) => expect(read(file)).toMatch(/position:\s*sticky/));
  });

  it('нет вёрстки шириной ровно 100vw (даёт горизонтальный скролл под скроллбар)', () => {
    const offenders = styleFiles
      .concat('src/assets/styles/global.scss')
      .filter((file) => /(?<!max-)width:\s*100vw\s*(!important)?;/.test(read(file)));

    expect(offenders, `Ширина 100vw: ${offenders.join(', ')}`).toEqual([]);
  });
});

describe('Адаптивность — поведение', () => {
  const renderLayout = () => {
    mockFetch(() => jsonOk({ results: [] }));
    return renderWithProviders(<MainLayout />, { route: '/' });
  };

  it('на мобильном сайдбар свёрнут', async () => {
    setViewportWidth(375);
    const { store } = renderLayout();

    expect(store.getState().ui.sidebarCollapsed).toBe(true);
    expect(document.querySelector('[class*="mobile"]')).toBeInTheDocument();
  });

  it('на десктопе сайдбар развёрнут и виден полностью', () => {
    setViewportWidth(1440);
    const { store } = renderLayout();

    expect(store.getState().ui.sidebarCollapsed).toBe(false);
    expect(screen.getByText('КАМПА')).toBeInTheDocument();
  });

  it('на планшете меню свёрнуто до иконок, но не выезжает поверх', () => {
    setViewportWidth(820);
    const { store } = renderLayout();

    expect(store.getState().ui.sidebarCollapsed).toBe(true);
    expect(screen.getByText('КМ')).toBeInTheDocument();
    expect(screen.queryByLabelText('Закрыть меню')).not.toBeInTheDocument();
  });

  it('раскрытое вручную меню на планшете не сворачивается само', () => {
    setViewportWidth(820);
    const { store } = renderLayout();

    store.dispatch({ type: 'ui/setSidebarCollapsed', payload: false });
    setViewportWidth(900);

    expect(store.getState().ui.sidebarCollapsed).toBe(false);
  });

  it('с планшета на компьютер меню снова разворачивается', () => {
    setViewportWidth(820);
    const { store } = renderLayout();
    setViewportWidth(1440);

    expect(store.getState().ui.sidebarCollapsed).toBe(false);
  });

  it('на мобильном открытое меню закрывается по тапу вне его', async () => {
    setViewportWidth(375);
    const { store } = renderLayout();

    store.dispatch({ type: 'ui/setSidebarCollapsed', payload: false });
    const backdrop = await screen.findByLabelText('Закрыть меню');
    await userEvent.setup().click(backdrop);

    expect(store.getState().ui.sidebarCollapsed).toBe(true);
  });

  it('переход в мобильную ширину сворачивает открытый сайдбар', () => {
    setViewportWidth(1440);
    const { store } = renderLayout();
    expect(store.getState().ui.sidebarCollapsed).toBe(false);

    setViewportWidth(375);

    expect(store.getState().ui.sidebarCollapsed).toBe(true);
  });
});
