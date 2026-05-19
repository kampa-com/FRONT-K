import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Form, Input, Select, Switch, message, Spin } from 'antd';
import { Package, ArrowLeft } from 'lucide-react';
import {
  useGetProductByIdQuery,
  useUpdateProductMutation,
  useGetCategoriesQuery,
} from '@/api/productApi';
import { useGetWarehousesQuery } from '@/api/warehouseApi';
import styles from './ProductCreatePage.module.scss';

const { TextArea } = Input;

const normalizeOptionalNumber = (value) =>
  value === undefined || value === null || value === '' ? '0' : value;

const ProductEditPage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [form] = Form.useForm();

  const { data: productData, isLoading: isLoadingProduct } = useGetProductByIdQuery(id);
  const [updateProduct, { isLoading: isUpdating }] = useUpdateProductMutation();
  const { data: categoriesData } = useGetCategoriesQuery();
  const { data: warehousesData, isLoading: isLoadingWarehouses } = useGetWarehousesQuery();

  const categories = categoriesData?.results || [];
  const warehouses = warehousesData?.results || warehousesData || [];

  useEffect(() => {
    if (!productData) {
      return;
    }

    form.setFieldsValue({
      name: productData.name,
      sku: productData.sku,
      barcode: productData.barcode || '',
      category: productData.category?.id || productData.category,
      warehouse: productData.warehouse?.id || productData.warehouse,
      description: productData.description || '',
      unit: productData.unit,
      purchase_price: productData.purchase_price ?? '0.00',
      selling_price: productData.selling_price ?? '0.00',
      regional_price: productData.regional_price ?? productData.selling_price ?? '0.00',
      vip_price: productData.vip_price ?? productData.selling_price ?? '0.00',
      min_stock: productData.min_stock ?? '0.00',
      is_active: productData.is_active ?? true,
    });
  }, [productData, form]);

  const handleSubmit = async (values) => {
    try {
      await updateProduct({
        id,
        name: values.name,
        sku: values.sku,
        barcode: values.barcode || '',
        category: values.category,
        warehouse: values.warehouse,
        description: values.description || '',
        unit: values.unit,
        purchase_price: normalizeOptionalNumber(values.purchase_price),
        selling_price: normalizeOptionalNumber(values.selling_price),
        regional_price: normalizeOptionalNumber(values.regional_price || values.selling_price),
        vip_price: normalizeOptionalNumber(values.vip_price || values.selling_price),
        min_stock: normalizeOptionalNumber(values.min_stock),
        is_active: values.is_active,
      }).unwrap();

      message.success('Товар успешно обновлен');
      navigate('/products');
    } catch (error) {
      console.error('Update product error:', error);
      if (error?.data) {
        Object.entries(error.data).forEach(([field, messages]) => {
          message.error(`${field}: ${Array.isArray(messages) ? messages[0] : messages}`);
        });
      } else {
        message.error('Ошибка при обновлении товара');
      }
    }
  };

  if (isLoadingProduct) {
    return (
      <div className={styles.container}>
        <div style={{ textAlign: 'center', padding: '100px' }}>
          <Spin size="large" />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Button onClick={() => navigate('/products')} icon={<ArrowLeft size={18} />}>
          Назад
        </Button>
      </div>

      <Card
        title={
          <div className={styles.titleSection}>
            <Package className={styles.icon} />
            <h2 className={styles.title}>Редактирование товара</h2>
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
                rules={[{ required: true, message: 'Пожалуйста, введите название товара' }]}
              >
                <Input placeholder="Название товара" />
              </Form.Item>

              <Form.Item name="sku" rules={[{ required: true, message: 'Пожалуйста, введите артикул' }]}>
                <Input placeholder="Артикул" />
              </Form.Item>

              <Form.Item name="barcode">
                <Input placeholder="Штрихкод" />
              </Form.Item>

              <Form.Item name="category" rules={[{ required: true, message: 'Выберите категорию' }]}>
                <Select
                  placeholder="Категория"
                  options={categories.map((category) => ({
                    value: category.id,
                    label: category.name,
                  }))}
                />
              </Form.Item>

              <Form.Item name="warehouse" rules={[{ required: true, message: 'Выберите склад' }]}>
                <Select
                  placeholder="Склад"
                  loading={isLoadingWarehouses}
                  options={warehouses.map((warehouse) => ({
                    value: warehouse.id,
                    label: warehouse.name,
                  }))}
                />
              </Form.Item>

              <Form.Item name="unit" rules={[{ required: true, message: 'Выберите единицу измерения' }]}>
                <Select
                  placeholder="Единица измерения"
                  options={[
                    { value: 'pcs', label: 'шт' },
                    { value: 'kg', label: 'кг' },
                    { value: 'l', label: 'л' },
                    { value: 'm', label: 'м' },
                    { value: 'm2', label: 'м2' },
                    { value: 'm3', label: 'м3' },
                  ]}
                />
              </Form.Item>

              <Form.Item name="is_active" label="Активен" valuePropName="checked">
                <Switch />
              </Form.Item>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Цены и остатки</h3>
            <div className={styles.grid}>
              <Form.Item
                name="purchase_price"
                rules={[{ pattern: /^\d+(\.\d{1,2})?$/, message: 'Введите корректную цену' }]}
              >
                <Input type="number" placeholder="Цена закупки" step="0.01" />
              </Form.Item>

              <Form.Item
                name="selling_price"
                rules={[
                  { required: true, message: 'Пожалуйста, введите цену продажи' },
                  { pattern: /^\d+(\.\d{1,2})?$/, message: 'Введите корректную цену' },
                ]}
              >
                <Input type="number" placeholder="Стандартная цена" step="0.01" />
              </Form.Item>

              <Form.Item
                name="regional_price"
                rules={[{ pattern: /^\d+(\.\d{1,2})?$/, message: 'Введите корректную цену' }]}
              >
                <Input type="number" placeholder="Региональная цена" step="0.01" />
              </Form.Item>

              <Form.Item
                name="vip_price"
                rules={[{ pattern: /^\d+(\.\d{1,2})?$/, message: 'Введите корректную цену' }]}
              >
                <Input type="number" placeholder="VIP цена" step="0.01" />
              </Form.Item>

              <Form.Item
                name="min_stock"
                rules={[{ pattern: /^\d+(\.\d{1,2})?$/, message: 'Введите корректный остаток' }]}
              >
                <Input type="number" placeholder="Минимальный остаток" step="0.01" />
              </Form.Item>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Описание</h3>
            <Form.Item name="description">
              <TextArea placeholder="Описание товара" rows={4} />
            </Form.Item>
          </div>

          <div className={styles.actions}>
            <Button type="primary" htmlType="submit" loading={isUpdating}>
              Сохранить изменения
            </Button>
            <Button onClick={() => navigate('/products')} disabled={isUpdating}>
              Отмена
            </Button>
          </div>
        </Form>
      </Card>
    </div>
  );
};

export default ProductEditPage;
