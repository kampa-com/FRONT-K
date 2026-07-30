// Локальная дата в формате YYYY-MM-DD.
// new Date().toISOString() отдаёт дату в UTC: в Бишкеке (UTC+6) с 00:00 до 06:00
// это вчерашнее число — документы и фильтры создавались «задним числом».
const pad = (value) => String(value).padStart(2, '0');

export const toLocalIsoDate = (date = new Date()) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const today = () => toLocalIsoDate(new Date());
