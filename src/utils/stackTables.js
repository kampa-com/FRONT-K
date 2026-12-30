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

// Главная сумма строки, по убыванию важности: она встаёт справа от названия.
const AMOUNT_LABELS = [/^сумма/i, /^(стоимость|прибыль|выручка)/i, /(баланс|долг|должен|должны)/i, /^цена/i];
// Значения, понятные без подписи: дата, статус, клиент… Остальные («Остаток 139») подписываем.
const PLAIN_LABEL =
  /^(сумма|цена|дата|клиент|поставщик|контрагент|статус|склад|категория|телефон|email|тип|доставка|касса|метод|способ|роль|период|адрес|компания|артикул|примечание|комментарий|направление|источник|режим|операция|решение|документ|ед\.?)/i;
// Второстепенное: на узком экране скрываем, оно есть в просмотре записи.
const MINOR_LABEL = /^(тип цены|ответственный)/i;
const EMPTY_VALUE = /^[-–—]?$/;

// Роль колонки в карточке телефона: заголовок, фото, номер строки, сумма, действия.
const cellRoles = (labels) => {
  const isPlain = (label) => label && ![PHOTO_LABEL, INDEX_LABEL, ACTIONS_LABEL].some((re) => re.test(label));
  let title = labels.findIndex((label) => TITLE_LABEL.test(label));
  if (title === -1) title = labels.findIndex(isPlain);

  const amount = AMOUNT_LABELS.map((re) => labels.findIndex((label, index) => index !== title && re.test(label))).find(
    (index) => index !== -1
  );

  return labels.map((label, index) => {
    if (index === title) return 'title';
    if (index === amount) return 'amount';
    if (PHOTO_LABEL.test(label)) return 'photo';
    if (INDEX_LABEL.test(label)) return 'index';
    // Колонку кнопок часто оставляют без заголовка, она последняя.
    if (ACTIONS_LABEL.test(label) || (!label && index === labels.length - 1)) return 'actions';
    return '';
  });
};

const toggle = (element, name, on) => {
  if (on) element.setAttribute(name, '');
  else element.removeAttribute(name);
};

// Длинный текст в строке обрезается многоточием — полный показываем подсказкой.
const setFullText = (cell, text) => {
  if (cell.title && !cell.hasAttribute('data-auto-title')) return;
  const isLong = text.length > 24 && !cell.querySelector('button');
  toggle(cell, 'data-auto-title', isLong);
  if (isLong) cell.title = text;
  else cell.removeAttribute('title');
};

export const labelTable = (table) => {
  const labels = headerLabels(table);
  if (!labels) return;
  const roles = cellRoles(labels);
  Array.from(table.tHead.rows).forEach((row) =>
    cellsOf(row).forEach((cell) => toggle(cell, 'data-minor', MINOR_LABEL.test(cell.textContent.trim())))
  );

  Array.from(table.tBodies).forEach((body) => {
    Array.from(body.rows).forEach((row) => {
      // Строку с полями ввода в узкую полоску не сжимаем: там нужны подписи и место.
      toggle(row, 'data-form', row.querySelector('input:not([type="checkbox"]), textarea, .ant-select'));
      let column = 0;
      cellsOf(row).forEach((cell) => {
        const span = cell.colSpan || 1;
        const label = span === 1 ? labels[column] : '';
        if (label) cell.setAttribute('data-label', label);
        else cell.removeAttribute('data-label');
        const role = span === 1 ? roles[column] : '';
        if (role) cell.setAttribute('data-cell', role);
        else cell.removeAttribute('data-cell');
        const text = cell.textContent.trim();
        toggle(cell, 'data-minor', MINOR_LABEL.test(label || ''));
        toggle(cell, 'data-plain', PLAIN_LABEL.test(label || ''));
        toggle(cell, 'data-empty', label && EMPTY_VALUE.test(text) && !cell.querySelector('svg, img, button, input'));
        setFullText(cell, text);
        column += span;
      });
    });
  });

  table.setAttribute('data-stack', '');

  // В одну строку текст ставим, только пока таблица помещается; иначе разрешаем перенос.
  table.removeAttribute('data-tight');
  toggle(table, 'data-tight', table.parentElement && table.offsetWidth > table.parentElement.clientWidth + 1);
};

export const labelTables = (root) => {
  if (!root) return;
  root.querySelectorAll('table').forEach(labelTable);
};
