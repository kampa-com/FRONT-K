export const today = () => new Date().toISOString().split('T')[0];

export const monthStart = () => {
  const date = new Date();
  return new Date(date.getFullYear(), date.getMonth(), 1).toISOString().split('T')[0];
};

export const toList = (data) => {
  if (Array.isArray(data)) return data;
  return data?.results || data?.items || data?.data || [];
};

export const toNumber = (value) => Number(value || 0);

export const formatMoney = (value) => `${toNumber(value).toLocaleString('ru-RU')} KGS`;

export const getPeriodParams = (filters) =>
  filters.period
    ? { period: filters.period }
    : { start_date: filters.start_date, end_date: filters.end_date };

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
