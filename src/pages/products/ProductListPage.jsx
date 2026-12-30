import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Pagination, Select, Spin, Tag, message } from 'antd';
import { Barcode, Download, Package, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { Button, Card, CardContent } from '@/components/ui';
import {
  useDeleteProductMutation,
  useExportProductsMutation,
  useGetCategoriesQuery,
  useGetProductsQuery,
} from '@/api/productApi';
import { useGetWarehousesQuery } from '@/api/warehouseApi';
import { selectCurrentUser } from '@/store/slices/authSlice';
import { getRows, getTotal } from '@/utils/apiList';
import { getActiveProductPackages } from '@/utils/productPackages';
import { getEffectivePriceType, getEffectiveProductPrice, PRICE_TYPE_LABELS } from '@/utils/pricing';
import { getProductStock, isLowStock } from '@/utils/productStock';
import { downloadBlob } from '@/utils/downloadBlob';
import ProductImportModal from './ProductImportModal';
import ProductLabelModal from './ProductLabelModal';
import styles from './ProductListPage.module.scss';

const formatBoxQuantity = (value) => {
  const numeric = Number(value || 0);
  return Number.isInteger(numeric) ? String(numeric) : numeric.toFixed(2);
};

const getStockInBoxesText = (product, stock) => {
  if (stock === null || stock === undefined) {
    return null;
  }

  const primaryPackage = getActiveProductPackages(product)[0];
  const unitsPerPackage = Number(primaryPackage?.units_count || 0);

  if (!primaryPackage || unitsPerPackage <= 0) {
    return null;
  }

  return `${formatBoxQuantity(stock / unitsPerPackage)} ${primaryPackage.name}`;
};

const formatMoney = (value) => `${parseFloat(value || 0).toLocaleString('ru-RU')} сом`;

// Миниатюра товара. Фото приходит по штрих-коду (image_url) или загружается
// вручную (image). Внешняя ссылка может отдать 404/битую картинку — тогда
// по onError показываем плейсхолдер, а не сломанный значок.
const ProductThumb = ({ product }) => {
  const [failed, setFailed] = useState(false);
  const src = product.image_url || product.image;

  if (!src || failed) {
    return (
      <div className={styles.thumbPlaceholder} aria-hidden="true">
        <Package size={20} />
      </div>
    );
  }

  return (
    <img
      className={styles.thumb}
      src={src}
      alt={`Фото: ${product.name}`}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
};

const ProductListPage = () => {
  const navigate = useNavigate();
  const currentUser = useSelector(selectCurrentUser);
  const [searchText, setSearchText] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState(undefined);
  const [categoryFilter, setCategoryFilter] = useState(undefined);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const canManageProducts = ['super_admin', 'company_admin', 'manager'].includes(currentUser?.role);
  const canAccessProducts = Boolean(currentUser?.role) && currentUser?.role !== 'driver';
  const isReadOnly = !canManageProducts;

  const { data, isLoading, error } = useGetProductsQuery(
    {
      page,
      page_size: pageSize,
      search: searchText,
      ...(warehouseFilter ? { warehouse: warehouseFilter } : {}),
      ...(categoryFilter ? { category: categoryFilter } : {}),
    },
    { skip: !canAccessProducts }
  );
  const { data: warehousesData, isLoading: isLoadingWarehouses } = useGetWarehousesQuery(undefined, {
    skip: !canAccessProducts,
  });
  const { data: categoriesData, isLoading: isLoadingCategories } = useGetCategoriesQuery(
    { page_size: 200 },
    { skip: !canAccessProducts }
  );

  const [deleteProduct] = useDeleteProductMutation();
  const [exportProducts, { isLoading: isExporting }] = useExportProductsMutation();
  const [isImportOpen, setIsImportOpen] = useState(false);
  // Товар, для которого открыто окно печати этикеток.
  const [labelProduct, setLabelProduct] = useState(null);
  const warehouses = getRows(warehousesData);
  const categories = getRows(categoriesData);
  const products = getRows(data);
  const totalProducts = getTotal(data);

  const handleDelete = async (id) => {
    if (!window.confirm('Вы уверены, что хотите удалить этот товар?')) {
      return;
    }

    try {
      await deleteProduct(id).unwrap();
      message.success('Товар успешно удалён');
    } catch (deleteError) {
      console.error('Delete error:', deleteError);
      message.error('Ошибка при удалении товара');
    }
  };

  const handleExport = async () => {
    try {
      const blob = await exportProducts().unwrap();
      downloadBlob(blob, 'products.xlsx');
    } catch (exportError) {
      console.error('Export error:', exportError);
      message.error('Не удалось выгрузить товары');
    }
  };

  useEffect(() => {
    if (error) {
      message.error('Ошибка загрузки товаров');
    }
  }, [error]);

  if (!canAccessProducts) {
    return (
      <div className={styles.container}>
        <Card>
          <CardContent>
            <div style={{ textAlign: 'center', padding: 'var(--space-state)', color: 'var(--text-muted)' }}>
              Каталог товаров недоступен для вашей роли.
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <Package className={styles.icon} />
          <h1 className={styles.title}>Товары</h1>
        </div>
        {!isReadOnly && (
          <div className={styles.headerActions}>
            <Button variant="outline" onClick={() => navigate('/products/categories')}>
              Категории
            </Button>
            <Button variant="outline" onClick={() => setIsImportOpen(true)}>
              <Upload size={20} />
              Импорт
            </Button>
            <Button variant="outline" onClick={handleExport} disabled={isExporting}>
              <Download size={20} />
              Экспорт
            </Button>
            <Button className={styles.addButton} onClick={() => navigate('/products/create')}>
              <Plus size={20} />
              Добавить товар
            </Button>
          </div>
        )}
      </div>

      <Card>
        <CardContent>
          <div className={styles.filters}>
            <div className={styles.searchWrapper}>
              <Search className={styles.searchIcon} size={18} />
              <input
                type="text"
                placeholder="Поиск по названию или артикулу..."
                className={styles.searchInput}
                value={searchText}
                onChange={(event) => {
                  setPage(1);
                  setSearchText(event.target.value);
                }}
              />
            </div>
            <Select
              placeholder="Склад"
              allowClear
              value={warehouseFilter}
              loading={isLoadingWarehouses}
              onChange={(value) => {
                setPage(1);
                setWarehouseFilter(value);
              }}
              className={styles.warehouseFilter}
              options={warehouses.map((warehouse) => ({
                value: warehouse.id,
                label: warehouse.name,
              }))}
            />
            <Select
              placeholder="Категория"
              allowClear
              showSearch
              optionFilterProp="label"
              value={categoryFilter}
              loading={isLoadingCategories}
              onChange={(value) => {
                setPage(1);
                setCategoryFilter(value);
              }}
              className={styles.warehouseFilter}
              options={categories.map((category) => ({
                value: category.id,
                label: category.name,
              }))}
            />
          </div>

          {isLoading ? (
            <div style={{ textAlign: 'center', padding: 'var(--space-state)' }}>
              <Spin size="large" />
            </div>
          ) : (
            <>
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Фото</th>
                      <th>Название</th>
                      <th>Артикул</th>
                      <th className={styles.colCategory}>Категория</th>
                      <th className={styles.colWarehouse}>Склад</th>
                      <th>Остаток</th>
                      <th className={styles.colUnit}>Ед. изм.</th>
                      <th>Цена</th>
                      <th className={styles.colType}>Тип цены</th>
                      {!isReadOnly && <th>Действия</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {products.length === 0 ? (
                      <tr>
                        <td
                          colSpan={isReadOnly ? 9 : 10}
                          style={{ textAlign: 'center', padding: 'var(--space-state)' }}
                        >
                          Товары не найдены
                        </td>
                      </tr>
                    ) : (
                      products.map((product) => {
                        const stock = getProductStock(product);
                        const stockInBoxesText = getStockInBoxesText(product, stock);
                        const effectivePriceType = getEffectivePriceType(
                          product,
                          currentUser?.agent_price_type || 'standard'
                        );
                        const effectivePriceLabel =
                          product.effective_price_type_display ||
                          PRICE_TYPE_LABELS[effectivePriceType] ||
                          effectivePriceType;

                        return (
                          <tr key={product.id} className={styles.row}>
                            <td className={styles.colPhoto}>
                              <ProductThumb product={product} />
                            </td>
                            <td className={styles.colName} title={product.name}>{product.name}</td>
                            <td className={styles.colSku}>
                              <span className={styles.sku}>{product.sku}</span>
                            </td>
                            <td className={styles.colCategory}>{product.category?.name || product.category_name || '-'}</td>
                            <td className={styles.colWarehouse}>{product.warehouse_name || product.warehouse?.name || '-'}</td>
                            <td className={styles.colStock}>
                              <span
                                className={`${styles.stock} ${isLowStock(stock) ? styles.lowStock : ''}`}
                              >
                                {stock ?? '-'}
                              </span>
                              {stockInBoxesText ? (
                                <div className={styles.stockMeta}>{stockInBoxesText}</div>
                              ) : null}
                            </td>
                            <td className={styles.colUnit}>{product.unit_display || product.unit}</td>
                            <td className={`${styles.price} ${styles.colPrice}`}>{formatMoney(getEffectiveProductPrice(product, effectivePriceType))}</td>
                            <td className={styles.colType}>
                              <Tag color={effectivePriceType === 'vip' ? 'gold' : effectivePriceType === 'regional' ? 'blue' : 'default'}>
                                {effectivePriceLabel}
                              </Tag>
                            </td>
                            {!isReadOnly && (
                              <td className={styles.colActions}>
                                <div className={styles.actions}>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Этикетка: ${product.name}`}
                                    title="Напечатать этикетку со штрихкодом"
                                    onClick={() => setLabelProduct(product)}
                                  >
                                    <Barcode size={18} />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Изменить: ${product.name}`}
                                    onClick={() => navigate(`/products/edit/${product.id}`)}
                                  >
                                    <Pencil size={18} />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Удалить: ${product.name}`}
                                    onClick={() => handleDelete(product.id)}
                                  >
                                    <Trash2 size={18} />
                                  </Button>
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--space-md)' }}>
                <Pagination
                  current={page}
                  pageSize={pageSize}
                  total={totalProducts}
                  showSizeChanger
                  onChange={(nextPage, nextPageSize) => {
                    setPage(nextPage);
                    setPageSize(nextPageSize);
                  }}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>
      <ProductLabelModal
        product={labelProduct}
        open={Boolean(labelProduct)}
        onClose={() => setLabelProduct(null)}
      />

      <ProductImportModal
        open={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        warehouses={warehouses}
      />
    </div>
  );
};

export default ProductListPage;
