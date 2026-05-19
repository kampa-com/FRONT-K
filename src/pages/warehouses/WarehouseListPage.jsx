import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card } from '@/components/ui';
import { Warehouse, Plus, Pencil, Trash2 } from 'lucide-react';
import { Spin, message } from 'antd';
import { useGetWarehousesQuery, useDeleteWarehouseMutation } from '@/api/warehouseApi';
import styles from './WarehouseListPage.module.scss';

const WarehouseListPage = () => {
  const navigate = useNavigate();
  const { data, isLoading, error } = useGetWarehousesQuery();
  const [deleteWarehouse] = useDeleteWarehouseMutation();

  const warehouses = Array.isArray(data) ? data : data?.results || [];
  
  const handleDelete = async (id) => {
    try {
      await deleteWarehouse(id).unwrap();
      message.success('Склад успешно удален');
    } catch (err) {
      message.error('Ошибка при удалении склада');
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
          <div style={{ textAlign: 'center', padding: '50px' }}>
            <Spin size="large" />
          </div>
        ) : warehouses.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '50px', color: '#999' }}>
            Список складов пуст
          </div>
        ) : (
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
                    <td>{warehouse.company || '-'}</td>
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
                          onClick={() => navigate(`/warehouses/edit/${warehouse.id}`)}
                        >
                          <Pencil size={18} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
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
        )}
      </Card>
    </div>
  );
};

export default WarehouseListPage;
