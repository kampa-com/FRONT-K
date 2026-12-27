import dayjs from 'dayjs';
import 'dayjs/locale/ru';

dayjs.locale('ru');

// Прочерк вместо даты и суммы: пустое значение в документе — это «не указано»,
// а не сегодняшнее число и не «NaN». dayjs(undefined) возвращает текущий момент,
// из-за чего накладная без даты доставки выглядела оформленной сегодня.
export const EMPTY_VALUE = '—';

export const formatDate = (date, format = 'DD.MM.YYYY') => {
  if (date === null || date === undefined || date === '') return EMPTY_VALUE;
  const parsed = dayjs(date);
  return parsed.isValid() ? parsed.format(format) : EMPTY_VALUE;
};

export const formatDateTime = (date) => formatDate(date, 'DD.MM.YYYY HH:mm');

// Валюта проекта — сом. В данных (касса, отчёт) хранится код ISO «KGS»,
// а на экране и в выгрузках пишем понятное кассиру слово.
export const CURRENCY_LABEL = 'сом';
export const currencyLabel = (code) => (!code || code === 'KGS' ? CURRENCY_LABEL : code);

export const formatCurrency = (amount, currency = 'KGS') => {
  const value = Number(amount);
  if (!Number.isFinite(value)) return EMPTY_VALUE;

  return (
    new Intl.NumberFormat('ru-RU', {
      style: 'decimal',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value) +
    ' ' +
    currencyLabel(currency)
  );
};

export const formatNumber = (number) => {
  const value = Number(number);
  if (!Number.isFinite(value)) return EMPTY_VALUE;
  return new Intl.NumberFormat('ru-RU').format(value);
};

// Кыргызские номера — 12 цифр (996 + 9), российские — 11 (7 + 10).
// Раньше подходил только 11-значный формат, и +996 700 11 22 33 оставался «сырым».
export const formatPhone = (phone) => {
  const cleaned = ('' + phone).replace(/\D/g, '');

  const kg = cleaned.match(/^(996)(\d{3})(\d{2})(\d{2})(\d{2})$/);
  if (kg) {
    return `+${kg[1]} ${kg[2]} ${kg[3]}-${kg[4]}-${kg[5]}`;
  }

  const ru = cleaned.match(/^(\d{1})(\d{3})(\d{3})(\d{2})(\d{2})$/);
  if (ru) {
    return `+${ru[1]} ${ru[2]} ${ru[3]}-${ru[4]}-${ru[5]}`;
  }

  return phone;
};

export const truncateText = (text, maxLength = 50) => {
  // Поле с бэкенда бывает null — обрезать нечего, но и падать незачем.
  if (text === null || text === undefined) return '';
  const value = String(text);
  if (value.length <= maxLength) return value;
  return value.slice(0, maxLength) + '...';
};
