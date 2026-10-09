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

export const labelTable = (table) => {
  const labels = headerLabels(table);
  if (!labels) return;

  Array.from(table.tBodies).forEach((body) => {
    Array.from(body.rows).forEach((row) => {
      let column = 0;
      cellsOf(row).forEach((cell) => {
        const span = cell.colSpan || 1;
        const label = span === 1 ? labels[column] : '';
        if (label) cell.setAttribute('data-label', label);
        else cell.removeAttribute('data-label');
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
