// Параметры чека для кассового принтера 80 мм.
//
// RECEIPT_CHARS — сколько символов в строке просим у сервера. Принтер 80 мм печатает до 48 знаков
// шрифтом A; 42 — с запасом на поля, чтобы строка не переносилась ни на одной модели.
export const RECEIPT_CHARS = 42;

/**
 * Тестовый чек для проверки принтера без продажи: линейка по ширине строки покажет,
 * не обрезается ли печать справа, а время — что напечатано именно сейчас.
 */
export const buildTestReceipt = () => {
  const ruler = '1234567890'.repeat(Math.ceil(RECEIPT_CHARS / 10)).slice(0, RECEIPT_CHARS);
  const center = (text) =>
    text.padStart(Math.floor((RECEIPT_CHARS + text.length) / 2)).padEnd(RECEIPT_CHARS);

  return [
    center('ТЕСТ ПЕЧАТИ'),
    '='.repeat(RECEIPT_CHARS),
    ruler,
    new Date().toLocaleString('ru-RU'),
    '-'.repeat(RECEIPT_CHARS),
    center('Принтер работает'),
    '',
    '',
  ].join('\n');
};
