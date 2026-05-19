import { useNavigate } from 'react-router-dom';
import { Button, Card, Form, Input, Select, message } from 'antd';
import { Package, ArrowLeft } from 'lucide-react';
import { useCreateProductMutation, useGetCategoriesQuery } from '@/api/productApi';
import { useGetWarehousesQuery } from '@/api/warehouseApi';
import styles from './ProductCreatePage.module.scss';

const { TextArea } = Input;

const normalizeOptionalNumber = (value) => (value === undefined || value === null || value === '' ? '0' : value);

const ProductCreatePage = () => {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [createProduct, { isLoading }] = useCreateProductMutation();
  const { data: categoriesData } = useGetCategoriesQuery();
  const { data: warehousesData, isLoading: isLoadingWarehouses } = useGetWarehousesQuery();

  const categories = categoriesData?.results || [];
  const warehouses = warehousesData?.results || warehousesData || [];

  const handleSubmit = async (values) => {
    console.log('create');
    try {
      
      const productData = {
        name: values.name,
        sku: values.sku,
        category: values.category,
        warehouse: values.warehouse,
        unit: values.unit,
        selling_price: values.selling_price,
        vip_price: normalizeOptionalNumber(values.vip_price || values.selling_price),
        regional_price: normalizeOptionalNumber(values.regional_price || values.selling_price),
        purchase_price: normalizeOptionalNumber(values.purchase_price),
        min_stock: normalizeOptionalNumber(values.min_stock),
        description: values.description || '',
        barcode: values.barcode || '',
      };

      await createProduct(productData).unwrap();
      message.success('Товар успешно создан');
      navigate('/products');
    } catch (error) {
      console.error('Create error:', error);
      if (error.data) {
        Object.entries(error.data).forEach(([field, messages]) => {
          message.error(`${field}: ${Array.isArray(messages) ? messages[0] : messages}`);
        });
      } else {
        message.error('Ошибка при создании товара');
      }
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Button variant="ghost" onClick={() => navigate('/products')}>
          <ArrowLeft size={20} />
          Назад
        </Button>
      </div>

      <Card
        title={
          <div className={styles.titleSection}>
            <Package className={styles.icon} />
            <h2 className={styles.title}>Создание товара</h2>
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
                <Input placeholder="Штрих-код" />
              </Form.Item>
              <Form.Item name="category" rules={[{ required: false, message: 'Пожалуйста, выберите категорию' }]}>
                <Select placeholder="Категория">
                  {categories.map((cat) => (
                    <Select.Option key={cat.id} value={cat.id}>
                      {cat.name}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
              <Form.Item
                name="warehouse"
                rules={[{ required: true, message: 'Пожалуйста, выберите склад' }]}
              >
                <Select
                  placeholder="Склад"
                  loading={isLoadingWarehouses}
                  options={warehouses.map((warehouse) => ({
                    value: warehouse.id,
                    label: warehouse.name,
                  }))}
                />
              </Form.Item>
              <Form.Item name="unit" initialValue="pcs" rules={[{ required: true, message: 'Выберите единицу измерения' }]}>
                <Select placeholder="Единица измерения">
                  <Select.Option value="pcs">шт</Select.Option>
                  <Select.Option value="kg">кг</Select.Option>
                  <Select.Option value="l">л</Select.Option>
                  <Select.Option value="m">м</Select.Option>
                  <Select.Option value="m2">м²</Select.Option>
                  <Select.Option value="m3">м³</Select.Option>
                </Select>
              </Form.Item>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Цены и остатки</h3>
            <div className={styles.grid}>
              <Form.Item name="purchase_price" initialValue="0" rules={[{ pattern: /^\d+(\.\d{1,2})?$/, message: 'Введите корректную цену' }]}>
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
              <Form.Item name="min_stock" initialValue="0">
                <Input type="number" placeholder="Минимальный остаток" />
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
            <Button type="primary" htmlType="submit"  loading={isLoading}>
              Создать товар
            </Button>
            <Button type="button" variant="outline" onClick={() => navigate('/products')} disabled={isLoading}>
              Отмена
            </Button>
          </div>
        </Form>
      </Card>
    </div>
  );
};

export default ProductCreatePage;
