export const LOW_STOCK_THRESHOLD = 100;

const STOCK_FIELDS = [
  'total_stock',
  'totalStock',
  'stock',
  'stock_quantity',
  'stockQuantity',
  'warehouse_stock',
  'warehouseStock',
  'available_stock',
  'availableStock',
  'current_stock',
  'currentStock',
];

export const getProductStock = (value) => {
  if (!value || typeof value !== 'object') {
    return null;
  }

  for (const field of STOCK_FIELDS) {
    const raw = value[field];

    if (raw !== undefined && raw !== null && raw !== '') {
      const numeric = Number(raw);

      if (!Number.isNaN(numeric)) {
        return numeric;
      }
    }
  }

  if (value.product && typeof value.product === 'object') {
    return getProductStock(value.product);
  }

  return null;
};

export const isLowStock = (stock) => stock !== null && stock < LOW_STOCK_THRESHOLD;

const normalizeText = (value) => String(value || '').trim().toLowerCase();

export const getProductId = (value) => {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === 'number' || typeof value === 'string') {
    return value;
  }

  if (typeof value === 'object') {
    return value.id ?? value.product ?? null;
  }

  return null;
};

export const getStockMatchKeys = (value) => {
  if (!value || typeof value !== 'object') {
    return [];
  }

  const keys = new Set();
  const productId = getProductId(value.product ?? value);
  const sku = normalizeText(value.product_sku || value.sku || value.product?.sku);
  const productName = normalizeText(value.product_name || value.name || value.product?.name);
  const warehouseName = normalizeText(value.warehouse_name || value.warehouseName || value.warehouse?.name);

  if (productId !== null) {
    keys.add(`id:${productId}`);
  }

  if (sku) {
    keys.add(`sku:${sku}`);
    if (warehouseName) {
      keys.add(`sku:${sku}|warehouse:${warehouseName}`);
    }
  }

  if (productName) {
    keys.add(`name:${productName}`);
    if (warehouseName) {
      keys.add(`name:${productName}|warehouse:${warehouseName}`);
    }
  }

  return [...keys];
};

export const createStockMap = (stocks) => {
  const stockMap = new Map();

  (Array.isArray(stocks) ? stocks : []).forEach((stockItem) => {
    const quantity = getProductStock(stockItem);

    getStockMatchKeys(stockItem).forEach((key) => {
      if (!stockMap.has(key)) {
        stockMap.set(key, quantity);
      }
    });
  });

  return stockMap;
};

export const resolveStockFromMap = (stockMap, value) => {
  const keys = getStockMatchKeys(value);

  for (const key of keys) {
    if (stockMap.has(key)) {
      return stockMap.get(key);
    }
  }

  return getProductStock(value);
};
