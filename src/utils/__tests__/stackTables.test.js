import { describe, expect, it } from 'vitest';
import { labelTables } from '../stackTables';

const build = (html) => {
  const root = document.createElement('div');
  root.innerHTML = html;
  return root;
};

describe('labelTables', () => {
  it('подписывает ячейки текстом заголовков и помечает таблицу', () => {
    const root = build(`
      <table>
        <thead><tr><th>Название</th><th>Адрес</th><th>Действия</th></tr></thead>
        <tbody><tr><td>Склад 1</td><td>Бишкек</td><td><button>x</button></td></tr></tbody>
      </table>`);

    labelTables(root);

    const table = root.querySelector('table');
    const cells = [...root.querySelectorAll('td')].map((cell) => cell.getAttribute('data-label'));
    expect(table.hasAttribute('data-stack')).toBe(true);
    expect(cells).toEqual(['Название', 'Адрес', 'Действия']);
  });

  it('ячейка с colspan (пустой список, итог) остаётся без подписи', () => {
    const root = build(`
      <table>
        <thead><tr><th>Товар</th><th>Сумма</th></tr></thead>
        <tbody><tr><td colspan="2">Нет данных</td></tr></tbody>
      </table>`);

    labelTables(root);

    expect(root.querySelector('td').hasAttribute('data-label')).toBe(false);
  });

  it('таблица без thead не превращается в карточки', () => {
    const root = build('<table><tbody><tr><td>Итого</td><td>100</td></tr></tbody></table>');

    labelTables(root);

    expect(root.querySelector('table').hasAttribute('data-stack')).toBe(false);
  });

  it('повторный вызов обновляет подписи после смены данных', () => {
    const root = build(`
      <table>
        <thead><tr><th>A</th><th>B</th></tr></thead>
        <tbody></tbody>
      </table>`);
    labelTables(root);

    root.querySelector('tbody').innerHTML = '<tr><td>1</td><td>2</td></tr>';
    labelTables(root);

    expect([...root.querySelectorAll('td')].map((c) => c.dataset.label)).toEqual(['A', 'B']);
  });
});

describe('labelTables — роли ячеек карточки', () => {
  const rolesOf = (headers) => {
    const root = build(`
      <table>
        <thead><tr>${headers.map((text) => `<th>${text}</th>`).join('')}</tr></thead>
        <tbody><tr>${headers.map(() => '<td>x</td>').join('')}</tr></tbody>
      </table>`);
    labelTables(root);
    return [...root.querySelectorAll('td')].map((cell) => cell.dataset.cell);
  };

  it('находит фото, название и действия', () => {
    expect(rolesOf(['Фото', 'Название', 'Цена', 'Действия'])).toEqual(['photo', 'title', undefined, 'actions']);
  });

  it('заголовком становится номер, даже если первой стоит дата', () => {
    expect(rolesOf(['Дата', 'Продажа', 'Сумма'])).toEqual([undefined, 'title', undefined]);
  });

  it('без подходящей колонки берёт первую обычную; последняя без подписи — действия', () => {
    expect(rolesOf(['№', 'Дата', 'Сумма', ''])).toEqual(['index', 'title', undefined, 'actions']);
  });
});
