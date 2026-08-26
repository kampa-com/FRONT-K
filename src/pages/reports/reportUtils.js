// Дата берётся по локальному времени: toISOString() переводит в UTC и в поясах
// восточнее Гринвича (KG = UTC+6) сдвигает дату на день назад — период отчёта
// начинался с 30-го числа предыдущего месяца.
const pad = (value) => String(value).padStart(2, '0');

const toLocalIsoDate = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const today = () => toLocalIsoDate(new Date());

export const monthStart = () => {
  const date = new Date();
  return toLocalIsoDate(new Date(date.getFullYear(), date.getMonth(), 1));
};

export const toList = (data) => {
  if (Array.isArray(data)) return data;
  return data?.results || data?.items || data?.data || [];
};

export const getPaginatedBlock = (data, key) => {
  const block = data?.[key];

  if (!block) {
    return {
      count: 0,
      next: null,
      previous: null,
      results: [],
    };
  }

  if (Array.isArray(block)) {
    return {
      count: block.length,
      next: null,
      previous: null,
      results: block,
    };
  }

  return {
    count: block.count || 0,
    next: block.next || null,
    previous: block.previous || null,
    results: Array.isArray(block.results) ? block.results : [],
  };
};

export const getBlockResults = (data, key, fallbackKeys = []) => {
  const block = getPaginatedBlock(data, key);

  if (block.results.length > 0 || data?.[key]) {
    return block.results;
  }

  for (const fallbackKey of fallbackKeys) {
    const value = data?.[fallbackKey];
    if (Array.isArray(value)) {
      return value;
    }
  }

  return [];
};

export const getBlockCount = (data, key, fallbackValue = 0) => {
  const block = getPaginatedBlock(data, key);

  if (block.count > 0 || data?.[key]) {
    return block.count;
  }

  return fallbackValue;
};

export const toNumber = (value) => Number(value || 0);

// Без minimumFractionDigits toLocaleString съедал копейки (1 234,5) и округлял
// до трёх знаков — в отчётах суммы не сходились с документами.
export const formatMoney = (value) =>
  `${toNumber(value).toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} KGS`;

export const getPeriodParams = (filters) =>
  filters.period
    ? { period: filters.period }
    : { start_date: filters.start_date, end_date: filters.end_date };

export const cleanParams = (params) =>
  Object.fromEntries(
    Object.entries(params || {}).filter(
      ([, value]) => value !== undefined && value !== null && value !== ''
    )
  );

export const getSummaryValue = (data, keys, fallback = 0) => {
  for (const key of keys) {
    if (data?.summary?.[key] !== undefined && data?.summary?.[key] !== null) {
      return data.summary[key];
    }

    if (data?.[key] !== undefined && data?.[key] !== null) {
      return data[key];
    }
  }

  return fallback;
};

export const getItemValue = (item, keys, fallback = '-') => {
  for (const key of keys) {
    if (key.includes('.')) {
      const value = key.split('.').reduce((acc, part) => acc?.[part], item);
      if (value !== undefined && value !== null && value !== '') {
        return value;
      }
    }

    if (item?.[key] !== undefined && item?.[key] !== null && item?.[key] !== '') {
      return item[key];
    }
  }

  return fallback;
};

export const downloadBlob = (blob, filename) => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
};
