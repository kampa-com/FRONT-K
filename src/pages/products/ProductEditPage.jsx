import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Form, Input, Modal, Select, Spin, Switch, message } from 'antd';
import { ArrowLeft, Package, Plus, Trash2 } from 'lucide-react';
import {
  useGetCategoriesQuery,
  useGetProductByIdQuery,
  useUpdateProductMutation,
} from '@/api/productApi';
import {
  useAdjustStockMutation,
  useGetProductStocksQuery,
  useGetWarehousesQuery,
} from '@/api/warehouseApi';
import { getRows } from '@/utils/apiList';
import { getApiErrorMessages } from '@/utils/apiError';
import { getProductStock, isLowStock } from '@/utils/productStock';
import styles from './ProductCreatePage.module.scss';

const { TextArea } = Input;

const normalizeOptionalNumber = (value) =>
  value === undefined || value === null || value === '' ? '0' : value;
const normalizeSelectValue = (value) =>
  value === undefined || value === null || value === '' ? undefined : String(value);

const normalizePackages = (packages = []) =>
  packages
    .filter((item) =>
      ['name', 'code', 'barcode', 'units_count', 'purchase_price', 'selling_price'].some((field) =>
        Boolean(item?.[field])
      )
    )
    .map((item) => ({
      name: item.name?.trim() || '',
      code: item.code?.trim() || '',
      barcode: item.barcode?.trim() || '',
      units_count: normalizeOptionalNumber(item.units_count),
      purchase_price: normalizeOptionalNumber(item.purchase_price),
      selling_price: normalizeOptionalNumber(item.selling_price),
      vip_price: normalizeOptionalNumber(item.vip_price || item.selling_price),
      regional_price: normalizeOptionalNumber(item.regional_price || item.selling_price),
      is_active: item.is_active !== false,
    }));

const ProductEditPage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [form] = Form.useForm();
  const [adjustForm] = Form.useForm();
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);

  const imageUrl = Form.useWatch('image_url', form);

  const { data: productData, isLoading: isLoadingProduct } = useGetProductByIdQuery(id);
  const { data: productStocksData, refetch: refetchStocks } = useGetProductStocksQuery(
    { productId: id, page_size: 100 },
    { skip: !id }
  );
  const [updateProduct, { isLoading: isUpdating }] = useUpdateProductMutation();
  const [adjustStock, { isLoading: isAdjustingStock }] = useAdjustStockMutation();
  const { data: categoriesData } = useGetCategoriesQuery({ page_size: 200 });
  const { data: warehousesData, isLoading: isLoadingWarehouses } = useGetWarehousesQuery({
    page_size: 200,
  });

  const categories = getRows(categoriesData);
  const warehouses = getRows(warehousesData);
  const productStocks = getRows(productStocksData);
  const productWarehouseId = productData?.warehouse?.id || productData?.warehouse;
  const editableStock = useMemo(() => {
    if (!productStocks.length) {
      return null;
    }

    return (
      productStocks.find((item) => String(item.warehouse) === String(productWarehouseId)) ||
      productStocks[0]
    );
  }, [productWarehouseId, productStocks]);

  const currentStock =
    productStocks.reduce((sum, item) => sum + Number(item.quantity || 0), 0) ||
    getProductStock(productData);

  useEffect(() => {
    if (!productData) {
      return;
    }

    form.setFieldsValue({
      name: productData.name,
      sku: productData.sku,
      barcode: productData.barcode || '',
      category: productData.category?.id || productData.category,
      warehouse: normalizeSelectValue(productData.warehouse?.id || productData.warehouse),
      image_url: productData.image_url || '',
      description: productData.description || '',
      unit: productData.unit,
      purchase_price: productData.purchase_price ?? '0.00',
      selling_price: productData.selling_price ?? '0.00',
      regional_price: productData.regional_price ?? productData.selling_price ?? '0.00',
      vip_price: productData.vip_price ?? productData.selling_price ?? '0.00',
      min_stock: productData.min_stock ?? '0.00',
      is_active: productData.is_active ?? true,
      packages: (Array.isArray(productData.packages) ? productData.packages : []).map((item) => ({
        name: item.name || '',
        code: item.code || '',
        barcode: item.barcode || '',
        units_count: item.units_count ?? '0.00',
        purchase_price: item.purchase_price ?? '0.00',
        selling_price: item.selling_price ?? '0.00',
        regional_price: item.regional_price ?? item.selling_price ?? '0.00',
        vip_price: item.vip_price ?? item.selling_price ?? '0.00',
        is_active: item.is_active !== false,
      })),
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
        image_url: values.image_url || '',
        description: values.description || '',
        unit: values.unit,
        purchase_price: normalizeOptionalNumber(values.purchase_price),
        selling_price: normalizeOptionalNumber(values.selling_price),
        regional_price: normalizeOptionalNumber(values.regional_price || values.selling_price),
        vip_price: normalizeOptionalNumber(values.vip_price || values.selling_price),
        min_stock: normalizeOptionalNumber(values.min_stock),
        is_active: values.is_active,
        packages: normalizePackages(values.packages),
      }).unwrap();

      message.success('Товар успешно обновлен');
      navigate('/products');
    } catch (error) {
      console.error('Update product error:', error);
      getApiErrorMessages(error, 'Ошибка при обновлении товара').forEach((text) =>
        message.error(text)
      );
    }
  };

  const openAdjustModal = () => {
    if (!productWarehouseId) {
      message.warning('Сначала выберите склад для товара');
      return;
    }

    setIsAdjustModalOpen(true);
  };

  const closeAdjustModal = () => {
    setIsAdjustModalOpen(false);
    adjustForm.resetFields();
  };

  const handleAdjustSubmit = async (values) => {
    const quantity = Number(values.quantity || 0);
    const reserved = Number(values.reserved || 0);

    if (quantity < 0 || reserved < 0) {
      message.error('Количество и резерв не могут быть отрицательными');
      return;
    }

    if (reserved > quantity) {
      message.error('Резерв не может быть больше количества');
      return;
    }

    try {
      await adjustStock({
        product_id: Number(id),
        warehouse: productWarehouseId,
        quantity: quantity.toFixed(2),
        reserved: reserved.toFixed(2),
        note: values.note || '',
      }).unwrap();
      message.success('Остаток товара обновлен');
      closeAdjustModal();
      refetchStocks();
    } catch (error) {
      console.error('Adjust stock error:', error);
      getApiErrorMessages(error, 'Ошибка при корректировке остатка').forEach((text) =>
        message.error(text)
      );
    }
  };

  if (isLoadingProduct) {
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
              <div className={styles.stockInfo}>
                <div className={styles.stockMeta}>
                  <span className={styles.stockLabel}>Текущий остаток на складе</span>
                  <span className={`${styles.stockValue} ${isLowStock(currentStock) ? styles.lowStock : ''}`}>
                    {currentStock ?? '-'}
                  </span>
                </div>
                <Button onClick={openAdjustModal} disabled={!productWarehouseId}>
                  Изменить остаток
                </Button>
              </div>

              <Form.Item
                name="name"
                label="Название товара"
                className={styles.fullWidth}
                rules={[{ required: true, message: 'Пожалуйста, введите название товара' }]}
              >
                <Input />
              </Form.Item>

              <Form.Item
                name="sku"
                label="Артикул"
                rules={[{ required: true, message: 'Пожалуйста, введите артикул' }]}
              >
                <Input />
              </Form.Item>

              <Form.Item name="barcode" label="Штрихкод">
                <Input />
              </Form.Item>

              <Form.Item name="category" label="Категория">
                <Select
                  allowClear
                  options={categories.map((category) => ({
                    value: category.id,
                    label: category.name,
                  }))}
                />
              </Form.Item>

              <Form.Item
                name="warehouse"
                label="Склад"
                rules={[{ required: true, message: 'Выберите склад' }]}
              >
                <Select
                  loading={isLoadingWarehouses}
                  options={warehouses.map((warehouse) => ({
                    value: String(warehouse.id),
                    label: warehouse.name,
                  }))}
                />
              </Form.Item>

              <Form.Item
                name="unit"
                label="Единица измерения"
                rules={[{ required: true, message: 'Выберите единицу измерения' }]}
              >
                <Select
                  options={[
                    { value: 'kg', label: 'кг' },
                    { value: 'pcs', label: 'шт' },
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
                label="Цена закупки"
                rules={[{ pattern: /^\d+(\.\d{1,2})?$/, message: 'Введите корректную цену' }]}
              >
                <Input type="number" step="0.01" />
              </Form.Item>

              <Form.Item
                name="selling_price"
                label="Стандартная цена"
                rules={[
                  { required: true, message: 'Пожалуйста, введите цену продажи' },
                  { pattern: /^\d+(\.\d{1,2})?$/, message: 'Введите корректную цену' },
                ]}
              >
                <Input type="number" step="0.01" />
              </Form.Item>

              <Form.Item
                name="regional_price"
                label="Региональная цена"
                rules={[{ pattern: /^\d+(\.\d{1,2})?$/, message: 'Введите корректную цену' }]}
              >
                <Input type="number" step="0.01" />
              </Form.Item>

              <Form.Item
                name="vip_price"
                label="VIP цена"
                rules={[{ pattern: /^\d+(\.\d{1,2})?$/, message: 'Введите корректную цену' }]}
              >
                <Input type="number" step="0.01" />
              </Form.Item>

              <Form.Item
                name="min_stock"
                label="Минимальный остаток"
                rules={[{ pattern: /^\d+(\.\d{1,2})?$/, message: 'Введите корректный остаток' }]}
              >
                <Input type="number" step="0.01" />
              </Form.Item>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Изображение</h3>
            <div className={styles.imageRow}>
              {imageUrl ? (
                <img
                  className={styles.imagePreview}
                  src={imageUrl}
                  alt="Фото товара"
                  onError={(event) => {
                    event.currentTarget.style.display = 'none';
                  }}
                />
              ) : (
                <div className={styles.imagePlaceholder}>
                  <Package size={28} />
                </div>
              )}
              <Form.Item
                name="image_url"
                label="Ссылка на фото"
                className={styles.imageField}
                extra="Заполняется автоматически при заведении по штрих-коду. Можно вставить ссылку вручную."
              >
                <Input placeholder="https://..." allowClear />
              </Form.Item>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Описание</h3>
            <Form.Item name="description" label="Описание товара">
              <TextArea rows={4} />
            </Form.Item>
          </div>

          <div className={styles.section}>
            <Form.List name="packages">
              {(fields, { add, remove }) => (
                <>
                  <div className={styles.sectionHeader}>
                    <div>
                      <h3 className={styles.sectionTitle}>Упаковки</h3>
                      <p className={styles.sectionHint}>
                        Если сохранить список упаковок, backend пересоздаст их в текущем виде.
                      </p>
                    </div>
                    <Button type="dashed" onClick={() => add({ is_active: true })}>
                      <Plus size={16} />
                      Добавить упаковку
                    </Button>
                  </div>

                  <div className={styles.packageList}>
                    {fields.map((field) => (
                      <div key={field.key} className={styles.packageCard}>
                        <div className={styles.packageCardHeader}>
                          <h4>Упаковка #{field.name + 1}</h4>
                          <Button type="text" danger onClick={() => remove(field.name)}>
                            <Trash2 size={16} />
                          </Button>
                        </div>

                        <div className={styles.packageGrid}>
                          <Form.Item
                            name={[field.name, 'name']}
                            label="Название"
                            rules={[{ required: true, message: 'Введите название упаковки' }]}
                          >
                            <Input />
                          </Form.Item>
                          <Form.Item
                            name={[field.name, 'code']}
                            label="Код"
                            rules={[{ required: true, message: 'Введите код упаковки' }]}
                          >
                            <Input />
                          </Form.Item>
                          <Form.Item name={[field.name, 'barcode']} label="Штрихкод">
                            <Input />
                          </Form.Item>
                          <Form.Item
                            name={[field.name, 'units_count']}
                            label="Единиц внутри"
                            rules={[
                              { required: true, message: 'Укажите количество' },
                              { pattern: /^\d+(\.\d{1,2})?$/, message: 'Введите корректное число' },
                            ]}
                          >
                            <Input type="number" min="0.01" step="0.01" />
                          </Form.Item>
                          <Form.Item name={[field.name, 'purchase_price']} label="Цена закупки">
                            <Input type="number" min="0" step="0.01" />
                          </Form.Item>
                          <Form.Item name={[field.name, 'selling_price']} label="Стандартная цена">
                            <Input type="number" min="0" step="0.01" />
                          </Form.Item>
                          <Form.Item name={[field.name, 'regional_price']} label="Региональная цена">
                            <Input type="number" min="0" step="0.01" />
                          </Form.Item>
                          <Form.Item name={[field.name, 'vip_price']} label="VIP цена">
                            <Input type="number" min="0" step="0.01" />
                          </Form.Item>
                          <Form.Item
                            name={[field.name, 'is_active']}
                            label="Активна"
                            valuePropName="checked"
                            className={styles.packageSwitch}
                          >
                            <Switch />
                          </Form.Item>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </Form.List>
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

      <Modal
        title="Ручная корректировка остатка"
        open={isAdjustModalOpen}
        onCancel={closeAdjustModal}
        footer={null}
        destroyOnHidden
      >
        <Form
          form={adjustForm}
          layout="vertical"
          preserve={false}
          initialValues={{
            quantity: editableStock?.quantity ?? '0',
            reserved: editableStock?.reserved ?? '0',
            note: '',
          }}
          onFinish={handleAdjustSubmit}
        >
          <Form.Item
            name="quantity"
            label="Количество"
            rules={[{ required: true, message: 'Введите количество' }]}
          >
            <Input type="number" min="0" step="0.01" disabled={isAdjustingStock} />
          </Form.Item>

          <Form.Item
            name="reserved"
            label="Резерв"
            rules={[{ required: true, message: 'Введите резерв' }]}
          >
            <Input type="number" min="0" step="0.01" disabled={isAdjustingStock} />
          </Form.Item>

          <Form.Item name="note" label="Комментарий">
            <TextArea
              rows={3}
              placeholder="Например: Инвентаризация"
              disabled={isAdjustingStock}
            />
          </Form.Item>

          <div className={styles.actions}>
            <Button onClick={closeAdjustModal} disabled={isAdjustingStock}>
              Отмена
            </Button>
            <Button type="primary" htmlType="submit" loading={isAdjustingStock}>
              Сохранить
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default ProductEditPage;
