// На телефоне таблица не помещается в экран, поэтому CSS (global.scss, table[data-stack])
// превращает строки в карточки. Подпись каждой ячейки берётся из заголовка колонки.
// Таблицы без <thead> (итоги, служебные) не трогаем.

const cellsOf = (row) => Array.from(row.children).filter((cell) => cell.tagName === 'TD' || cell.tagName === 'TH');

const headerLabels = (table) => {
  const headRow = table.tHead?.rows?.[table.tHead.rows.length - 1];
  if (!headRow) return null;

  const labels = [];
  cellsOf(headRow).forEach((cell) => {
    const text = cell.textContent.trim();
    for (let i = 0; i < (cell.colSpan || 1); i += 1) labels.push(text);
  });

  return labels.some(Boolean) ? labels : null;
};

const PHOTO_LABEL = /^фото/i;
const INDEX_LABEL = /^№$/;
const ACTIONS_LABEL = /^действи/i;
const TITLE_LABEL = /^(название|наименование|номер|товар|имя|фио|сотрудник|компания|продажа|закупка)/i;

// Роль колонки в карточке телефона: заголовок, фото, номер строки, действия.
const cellRoles = (labels) => {
  const isPlain = (label) => label && ![PHOTO_LABEL, INDEX_LABEL, ACTIONS_LABEL].some((re) => re.test(label));
  let title = labels.findIndex((label) => TITLE_LABEL.test(label));
  if (title === -1) title = labels.findIndex(isPlain);

  return labels.map((label, index) => {
    if (index === title) return 'title';
    if (PHOTO_LABEL.test(label)) return 'photo';
    if (INDEX_LABEL.test(label)) return 'index';
    // Колонку кнопок часто оставляют без заголовка, она последняя.
    if (ACTIONS_LABEL.test(label) || (!label && index === labels.length - 1)) return 'actions';
    return '';
  });
};

export const labelTable = (table) => {
  const labels = headerLabels(table);
  if (!labels) return;
  const roles = cellRoles(labels);

  Array.from(table.tBodies).forEach((body) => {
    Array.from(body.rows).forEach((row) => {
      let column = 0;
      cellsOf(row).forEach((cell) => {
        const span = cell.colSpan || 1;
        const label = span === 1 ? labels[column] : '';
        if (label) cell.setAttribute('data-label', label);
        else cell.removeAttribute('data-label');
        const role = span === 1 ? roles[column] : '';
        if (role) cell.setAttribute('data-cell', role);
        else cell.removeAttribute('data-cell');
        column += span;
      });
    });
  });

  table.setAttribute('data-stack', '');
};

export const labelTables = (root) => {
  if (!root) return;
  root.querySelectorAll('table').forEach(labelTable);
};
