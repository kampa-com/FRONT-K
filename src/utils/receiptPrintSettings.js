// Настройки печати чека на кассе. Хранятся в браузере кассира: принтер и ширина
// ленты — свойства конкретного рабочего места, а не пользователя или компании.
const STORAGE_KEY = 'kampa-receipt-printer';

// pageMm — ширина ленты (и страницы при печати); widthMm — печатаемая часть;
// chars — сколько символов в строке просим у сервера; fontPt подобран так, чтобы строка из
// chars моноширинных знаков заняла всю печатаемую ширину.
export const PAPER_SIZES = {
  58: { label: '58 мм', pageMm: 58, chars: 32, widthMm: 48, fontPt: 7 },
  80: { label: '80 мм', pageMm: 80, chars: 42, widthMm: 72, fontPt: 8.1 },
};

const LINE_HEIGHT = 1.2; // тот же коэффициент, что у блока чека в ReceiptPrinter.module.scss
const PT_TO_MM = 25.4 / 72;
const FEED_MM = 12; // запас снизу: пока лента дойдёт до ножа, текст не должен уйти за край
const MIN_HEIGHT_MM = 40;
const MAX_HEIGHT_MM = 1500;

/**
 * Высота страницы чека в миллиметрах по числу строк текста.
 *
 * Драйверы термопринтеров заводят бумагу «рулон» длиной в метры — без явного размера
 * Chrome печатает на странице такой длины, и принтер протягивает пустую ленту до конца.
 * Поэтому высоту страницы ставим по содержимому.
 */
export const receiptPageHeightMm = (text, paper = '58') => {
  const size = PAPER_SIZES[paper] || PAPER_SIZES[58];
  const lines = String(text || '').split(/\r?\n/).length;
  const height = Math.ceil(lines * size.fontPt * LINE_HEIGHT * PT_TO_MM + FEED_MM);
  return Math.min(Math.max(height, MIN_HEIGHT_MM), MAX_HEIGHT_MM);
};

export const DEFAULT_PRINT_SETTINGS = { auto: true, paper: '58' };

export const loadPrintSettings = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (parsed && typeof parsed === 'object') {
      return {
        auto: parsed.auto !== false,
        paper: PAPER_SIZES[parsed.paper] ? String(parsed.paper) : DEFAULT_PRINT_SETTINGS.paper,
      };
    }
  } catch {
    // Хранилище недоступно или значение испорчено — работаем с настройками по умолчанию.
  }
  return { ...DEFAULT_PRINT_SETTINGS };
};

export const savePrintSettings = (settings) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Без хранилища настройка просто не переживёт перезагрузку страницы.
  }
};
