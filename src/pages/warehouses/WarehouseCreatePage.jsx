import { useNavigate } from 'react-router-dom';
import { Button, Input, Card } from '@/components/ui';
import { Form, Switch, message } from 'antd';
import { Warehouse, ArrowLeft } from 'lucide-react';
import { useCreateWarehouseMutation } from '@/api/warehouseApi';
import styles from './WarehouseCreatePage.module.scss';

const WarehouseCreatePage = () => {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [createWarehouse, { isLoading }] = useCreateWarehouseMutation();

  const handleSubmit = async (values) => {
    try {
      await createWarehouse({
        name: values.name,
        address: values.address || '',
        is_active: values.is_active ?? true,
      }).unwrap();

      message.success('Склад успешно создан');
      navigate('/warehouses');
    } catch (error) {
      console.error('Create warehouse error:', error);

      if (error.data) {
        Object.entries(error.data).forEach(([field, messages]) => {
          message.error(`${field}: ${Array.isArray(messages) ? messages[0] : messages}`);
        });
      } else {
        message.error('Ошибка при создании склада');
      }
    }
  };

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
            <h2 className={styles.title}>Создание склада</h2>
          </div>
        }
      >
        <Form
          form={form}
          onFinish={handleSubmit}
          layout="vertical"
          className={styles.form}
          initialValues={{ is_active: true }}
        >
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Основная информация</h3>
            <div className={styles.grid}>
              <Form.Item
                name="name"
                className={styles.fullWidth}
                rules={[{ required: true, message: 'Введите название склада' }]}
              >
                <Input placeholder="Название склада" disabled={isLoading} />
              </Form.Item>

              <Form.Item name="address" className={styles.fullWidth}>
                <Input placeholder="Адрес" disabled={isLoading} />
              </Form.Item>

              <Form.Item name="is_active" label="Активен" valuePropName="checked">
                <Switch disabled={isLoading} />
              </Form.Item>
            </div>
          </div>

          <div className={styles.actions}>
            <Button type="primary" htmlType="submit" loading={isLoading}>
              Создать склад
            </Button>
            <Button type="button" variant="outline" onClick={() => navigate('/warehouses')} disabled={isLoading}>
              Отмена
            </Button>
          </div>
        </Form>
      </Card>
    </div>
  );
};

export default WarehouseCreatePage;
