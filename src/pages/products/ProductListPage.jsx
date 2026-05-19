import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, CardContent } from '@/components/ui';
import { Package, Plus, Pencil, Trash2, Search } from 'lucide-react';
import { useGetProductsQuery, useDeleteProductMutation } from '@/api/productApi';
import { message, Select, Spin } from 'antd';
import { useGetWarehousesQuery } from '@/api/warehouseApi';
import styles from './ProductListPage.module.scss';

const ProductListPage = () => {
  const navigate = useNavigate();
  const [searchText, setSearchText] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState(undefined);
  const page = 1;

  // Получение списка товаров
  const { data, isLoading, error } = useGetProductsQuery({
    page,
    page_size: 20,
    search: searchText,
    ...(warehouseFilter ? { warehouse: warehouseFilter } : {}),
  });
  const { data: warehousesData, isLoading: isLoadingWarehouses } = useGetWarehousesQuery();

  const [deleteProduct] = useDeleteProductMutation();
  const warehouses = warehousesData?.results || warehousesData || [];

  const handleDelete = async (id) => {
    if (window.confirm('Вы уверены, что хотите удалить этот товар?')) {
      try {
        await deleteProduct(id).unwrap();
        message.success('Товар успешно удален');
      } catch (error) {
        console.error('Delete error:', error);
        message.error('Ошибка при удалении товара');
      }
    }
  };

  useEffect(() => {
    if (error) {
      message.error('Ошибка загрузки товаров');
    }
  }, [error]);

  const products = data?.results || [];

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <Package className={styles.icon} />
          <h1 className={styles.title}>Товары</h1>
        </div>
        <div className={styles.headerActions}>
          <Button variant="outline" onClick={() => navigate('/products/categories')}>
            Категории
          </Button>
          <Button onClick={() => navigate('/products/create')}>
            <Plus size={20} />
            Добавить товар
          </Button>
        </div>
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
                onChange={(e) => setSearchText(e.target.value)}
              />
            </div>
            <Select
              placeholder="Склад"
              allowClear
              value={warehouseFilter}
              loading={isLoadingWarehouses}
              onChange={setWarehouseFilter}
              className={styles.warehouseFilter}
              options={warehouses.map((warehouse) => ({
                value: warehouse.id,
                label: warehouse.name,
              }))}
            />
          </div>

          {isLoading ? (
            <div style={{ textAlign: 'center', padding: '40px' }}>
              <Spin size="large" />
            </div>
          ) : (
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Название</th>
                    <th>Артикул</th>
                    <th>Категория</th>
                    <th>Склад</th>
                    <th>Ед. изм.</th>
                    <th>Стандарт</th>
                    <th>Регион</th>
                    <th>VIP</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {products.length === 0 ? (
                    <tr>
                      <td colSpan="9" style={{ textAlign: 'center', padding: '40px' }}>
                        Товары не найдены
                      </td>
                    </tr>
                  ) : (
                    products.map((product) => (
                      <tr key={product.id}>
                        <td>{product.name}</td>
                        <td>
                          <span className={styles.sku}>{product.sku}</span>
                        </td>
                        <td>{product.category?.name || '-'}</td>
                        <td>{product.warehouse_name || product.warehouse?.name || '-'}</td>
                        <td>{product.unit}</td>
                        <td className={styles.price}>
                          {parseFloat(product.selling_price).toLocaleString('ru-RU')} ₽
                        </td>
                        <td className={styles.price}>
                          {parseFloat(product.regional_price || product.selling_price || 0).toLocaleString('ru-RU')} ₽
                        </td>
                        <td className={styles.price}>
                          {parseFloat(product.vip_price || product.selling_price || 0).toLocaleString('ru-RU')} ₽
                        </td>
                        <td>
                          <div className={styles.actions}>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => navigate(`/products/edit/${product.id}`)}
                            >
                              <Pencil size={18} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDelete(product.id)}
                            >
                              <Trash2 size={18} />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ProductListPage;
