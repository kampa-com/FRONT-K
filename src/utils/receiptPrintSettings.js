// Настройки печати чека на кассе. Хранятся в браузере кассира: принтер и ширина
// ленты — свойства конкретного рабочего места, а не пользователя или компании.
const STORAGE_KEY = 'kampa-receipt-printer';

// chars — сколько символов в строке просим у сервера; widthMm — печатаемая ширина ленты;
// fontPt подобран так, чтобы строка из chars моноширинных знаков заняла всю ширину.
export const PAPER_SIZES = {
  58: { label: '58 мм', chars: 32, widthMm: 48, fontPt: 7 },
  80: { label: '80 мм', chars: 42, widthMm: 72, fontPt: 8.1 },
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
