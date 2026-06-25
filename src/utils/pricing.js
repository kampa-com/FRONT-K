export const PRICE_TYPE_OPTIONS = [
  { value: 'standard', label: '\u0421\u0442\u0430\u043d\u0434\u0430\u0440\u0442\u043d\u0430\u044f \u0446\u0435\u043d\u0430' },
  { value: 'regional', label: '\u0420\u0435\u0433\u0438\u043e\u043d\u0430\u043b\u044c\u043d\u0430\u044f \u0446\u0435\u043d\u0430' },
  { value: 'vip', label: 'VIP \u0446\u0435\u043d\u0430' },
];

export const PRICE_TYPE_LABELS = PRICE_TYPE_OPTIONS.reduce(
  (acc, option) => ({ ...acc, [option.value]: option.label }),
  {}
);

export const getProductPrice = (product, priceType = 'standard') => {
  if (priceType === 'vip') {
    return product?.vip_price ?? product?.selling_price ?? '0.00';
  }

  if (priceType === 'regional') {
    return product?.regional_price ?? product?.selling_price ?? '0.00';
  }

  return product?.selling_price ?? '0.00';
};

export const getEffectivePriceType = (product, fallback = 'standard') =>
  product?.effective_price_type || fallback;

export const getEffectiveProductPrice = (product, fallbackPriceType = 'standard') => {
  if (product?.effective_price !== undefined && product?.effective_price !== null && product?.effective_price !== '') {
    return product.effective_price;
  }

  return getProductPrice(product, getEffectivePriceType(product, fallbackPriceType));
};
