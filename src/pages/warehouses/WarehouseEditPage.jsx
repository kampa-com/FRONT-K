import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Input, Card } from '@/components/ui';
import { Form, Spin, Switch, message } from 'antd';
import { Warehouse, ArrowLeft } from 'lucide-react';
import {
  useGetWarehouseByIdQuery,
  useUpdateWarehouseMutation,
} from '@/api/warehouseApi';
import styles from './WarehouseCreatePage.module.scss';

const WarehouseEditPage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [form] = Form.useForm();
  const { data: warehouse, isLoading: isLoadingWarehouse } = useGetWarehouseByIdQuery(id);
  const [updateWarehouse, { isLoading: isUpdating }] = useUpdateWarehouseMutation();

  useEffect(() => {
    if (warehouse) {
      form.setFieldsValue({
        name: warehouse.name,
        address: warehouse.address || '',
        is_active: warehouse.is_active ?? true,
      });
    }
  }, [form, warehouse]);

  const handleSubmit = async (values) => {
    try {
      await updateWarehouse({
        id,
        name: values.name,
        address: values.address || '',
        is_active: values.is_active ?? true,
      }).unwrap();

      message.success('Склад успешно обновлен');
      navigate('/warehouses');
    } catch (error) {
      console.error('Update warehouse error:', error);

      if (error.data) {
        Object.entries(error.data).forEach(([field, messages]) => {
          message.error(`${field}: ${Array.isArray(messages) ? messages[0] : messages}`);
        });
      } else {
        message.error('Ошибка при обновлении склада');
      }
    }
  };

  if (isLoadingWarehouse) {
    return (
      <div className={styles.container}>
        <div style={{ textAlign: 'center', padding: 'var(--space-state)' }}>
          <Spin size="large" />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Button variant="ghost" onClick={() => navigate('/warehouses')}>
          <ArrowLeft size={20} />
          Назад
        </Button>
      </div>

      <Card
        title={
          <div className={styles.titleSection}>
            <Warehouse className={styles.icon} />
            <h2 className={styles.title}>Редактирование склада</h2>
          </div>
        }
      >
        <Form form={form} onFinish={handleSubmit} layout="vertical" className={styles.form}>
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Основная информация</h3>
            <div className={styles.grid}>
              <Form.Item
                name="name"
                className={styles.fullWidth}
                rules={[{ required: true, message: 'Введите название склада' }]}
              >
                <Input placeholder="Название склада" disabled={isUpdating} />
              </Form.Item>

              <Form.Item name="address" className={styles.fullWidth}>
                <Input placeholder="Адрес" disabled={isUpdating} />
              </Form.Item>

              <Form.Item name="is_active" label="Активен" valuePropName="checked">
                <Switch disabled={isUpdating} />
              </Form.Item>
            </div>
          </div>

          <div className={styles.actions}>
            <Button type="primary" htmlType="submit" loading={isUpdating}>
              Сохранить изменения
            </Button>
            <Button type="button" variant="outline" onClick={() => navigate('/warehouses')} disabled={isUpdating}>
              Отмена
            </Button>
          </div>
        </Form>
      </Card>
    </div>
  );
};

export default WarehouseEditPage;
