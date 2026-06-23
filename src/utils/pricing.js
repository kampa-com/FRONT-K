export const PRICE_TYPE_OPTIONS = [
  { value: 'standard', label: 'Стандартная цена' },
  { value: 'regional', label: 'Региональная цена' },
  { value: 'vip', label: 'VIP цена' },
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
