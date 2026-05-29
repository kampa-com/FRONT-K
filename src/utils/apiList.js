export const getRows = (data) => (Array.isArray(data) ? data : data?.results || []);

export const getTotal = (data) =>
  Array.isArray(data) ? data.length : Number(data?.count || 0);

export const normalizePaginated = (data) => ({
  rows: getRows(data),
  total: getTotal(data),
  hasNext: Boolean(data?.next),
  hasPrev: Boolean(data?.previous),
});
