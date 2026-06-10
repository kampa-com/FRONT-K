import { getProductPrice } from './pricing';

export const PACKAGE_SALE_MODE = 'package';
export const UNIT_SALE_MODE = 'unit';
export const PACKAGE_PURCHASE_MODE = 'package';
export const UNIT_PURCHASE_MODE = 'unit';

export const getProductPackages = (product) =>
  Array.isArray(product?.packages) ? product.packages : [];

export const getActiveProductPackages = (product) =>
  getProductPackages(product).filter((item) => item?.is_active !== false);

export const getProductPackageById = (product, packageId) =>
  getProductPackages(product).find((item) => String(item.id) === String(packageId));

export const getPackagePrice = (pkg, priceType = 'standard', product) => {
  if (!pkg) {
    return getProductPrice(product, priceType);
  }

  if (priceType === 'vip') {
    return pkg.vip_price ?? pkg.selling_price ?? getProductPrice(product, priceType);
  }

  if (priceType === 'regional') {
    return pkg.regional_price ?? pkg.selling_price ?? getProductPrice(product, priceType);
  }

  return pkg.selling_price ?? getProductPrice(product, priceType);
};

export const getPackageUnitsCount = (product, item) => {
  const selectedPackage = getProductPackageById(product, item?.package);
  const packageUnitsCount = selectedPackage?.units_count ?? item?.packageUnitsCount ?? 0;
  return Number(packageUnitsCount || 0);
};

export const getPackageUnitPrice = (product, item, priceType = 'standard') => {
  const selectedPackage = getProductPackageById(product, item?.package);
  const packageUnitsCount = getPackageUnitsCount(product, item);

  if (!selectedPackage || packageUnitsCount <= 0) {
    return Number(getProductPrice(product, priceType) || 0);
  }

  return Number(getPackagePrice(selectedPackage, priceType, product) || 0) / packageUnitsCount;
};

export const getSaleItemBaseQuantity = (product, item) => {
  if (item?.mode === PACKAGE_SALE_MODE) {
    return Number(item?.package_quantity || 0) * getPackageUnitsCount(product, item);
  }

  return Number(item?.quantity || 0);
};

export const getPackagePurchaseUnitPrice = (product, item) => {
  const selectedPackage = getProductPackageById(product, item?.package);
  const packageUnitsCount = getPackageUnitsCount(product, item);

  if (!selectedPackage || packageUnitsCount <= 0) {
    return Number(product?.purchase_price || item?.price || 0);
  }

  return Number(selectedPackage.purchase_price || 0) / packageUnitsCount;
};

export const getPurchaseItemBaseQuantity = (product, item) => {
  if (item?.mode === PACKAGE_PURCHASE_MODE) {
    return Number(item?.package_quantity || 0) * getPackageUnitsCount(product, item);
  }

  return Number(item?.quantity || 0);
};
