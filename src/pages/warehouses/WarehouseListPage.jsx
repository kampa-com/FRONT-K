import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pagination, Spin, message } from 'antd';
import { Pencil, Plus, Trash2, Warehouse } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { useDeleteWarehouseMutation, useGetWarehousesQuery } from '@/api/warehouseApi';
import { getRows, getTotal } from '@/utils/apiList';
import styles from './WarehouseListPage.module.scss';

const WarehouseListPage = () => {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const { data, isLoading, error } = useGetWarehousesQuery({
    page,
    page_size: pageSize,
  });
  const [deleteWarehouse] = useDeleteWarehouseMutation();

  const warehouses = getRows(data);
  const totalWarehouses = getTotal(data);

  const handleDelete = async (id) => {
    try {
      await deleteWarehouse(id).unwrap();
      message.success('Склад успешно удален');
    } catch (deleteError) {
      console.error('Delete warehouse error:', deleteError);
      // Бэкенд объясняет причину (например, к складу привязаны товары) — показываем её.
      message.error(deleteError?.data?.detail || 'Ошибка при удалении склада');
    }
  };

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке складов');
    }
  }, [error]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <Warehouse className={styles.icon} />
          <h1 className={styles.title}>Склады</h1>
        </div>
        <Button onClick={() => navigate('/warehouses/create')}>
          <Plus size={20} />
          Добавить склад
        </Button>
      </div>

      <Card>
        {isLoading ? (
          <div style={{ textAlign: 'center', padding: 'var(--space-state)' }}>
            <Spin size="large" />
          </div>
        ) : warehouses.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 'var(--space-state)', color: 'var(--text-muted)' }}>
            Список складов пуст
          </div>
        ) : (
          <>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Название</th>
                    <th>Адрес</th>
                    <th>Компания</th>
                    <th>Статус</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {warehouses.map((warehouse) => (
                    <tr key={warehouse.id}>
                      <td className={styles.warehouseName}>{warehouse.name}</td>
                      <td>{warehouse.address || '-'}</td>
                      <td>{warehouse.company_name || warehouse.company || '-'}</td>
                      <td>
                        <span className={warehouse.is_active ? styles.statusActive : styles.statusInactive}>
                          {warehouse.is_active ? 'Активен' : 'Неактивен'}
                        </span>
                      </td>
                      <td>
                        <div className={styles.actions}>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Изменить склад ${warehouse.name}`}
                            onClick={() => navigate(`/warehouses/edit/${warehouse.id}`)}
                          >
                            <Pencil size={18} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Удалить склад ${warehouse.name}`}
                            onClick={() => handleDelete(warehouse.id)}
                          >
                            <Trash2 size={18} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--space-md)' }}>
              <Pagination
                current={page}
                pageSize={pageSize}
                total={totalWarehouses}
                showSizeChanger
                onChange={(nextPage, nextPageSize) => {
                  setPage(nextPage);
                  setPageSize(nextPageSize);
                }}
              />
            </div>
          </>
        )}
      </Card>
    </div>
  );
};

export default WarehouseListPage;
