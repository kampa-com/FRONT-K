import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Form, Input, Select, Spin, Switch, message } from 'antd';
import { ArrowLeft, Package, Plus, ScanLine, Trash2 } from 'lucide-react';
import {
  useCreateProductMutation,
  useGetCategoriesQuery,
  useLazyGetProductByBarcodeQuery,
} from '@/api/productApi';
import { useGetWarehousesQuery } from '@/api/warehouseApi';
import { getRows } from '@/utils/apiList';
import { getApiErrorMessages } from '@/utils/apiError';
import styles from './ProductCreatePage.module.scss';

const { TextArea } = Input;
const PRODUCT_CREATE_DRAFT_KEY = 'product-create-draft';
const INITIAL_FORM_VALUES = {
  unit: 'kg',
  purchase_price: '0',
  min_stock: '0',
  initial_quantity: '0',
  packages: [],
};

const normalizeOptionalNumber = (value) =>
  value === undefined || value === null || value === '' ? '0' : value;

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

const ProductCreatePage = () => {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const hasRestoredDraft = useRef(false);
  // Из какой внешней базы пришло название — показываем это под полем штрих-кода
  const [barcodeSource, setBarcodeSource] = useState('');
  const lastLookedUpBarcode = useRef('');
  const [lookupBarcode, { isFetching: isLookingUp }] = useLazyGetProductByBarcodeQuery();
  const [createProduct, { isLoading }] = useCreateProductMutation();
  const { data: categoriesData } = useGetCategoriesQuery({ page_size: 200 });
  const { data: warehousesData, isLoading: isLoadingWarehouses } = useGetWarehousesQuery({
    page_size: 200,
  });

  const categories = getRows(categoriesData);
  const warehouses = getRows(warehousesData);
  // Ссылка на фото: подставляется при скане штрих-кода или вводится вручную.
  const imageUrl = Form.useWatch('image_url', form);

  useEffect(() => {
    if (hasRestoredDraft.current) {
      return;
    }

    hasRestoredDraft.current = true;

    try {
      const savedDraft = localStorage.getItem(PRODUCT_CREATE_DRAFT_KEY);

      if (!savedDraft) {
        form.setFieldsValue(INITIAL_FORM_VALUES);
        return;
      }

      const parsedDraft = JSON.parse(savedDraft);
      form.setFieldsValue({ ...INITIAL_FORM_VALUES, ...parsedDraft });
      message.info('Черновик товара восстановлен');
    } catch (error) {
      console.error('Restore product draft error:', error);
      form.setFieldsValue(INITIAL_FORM_VALUES);
    }
  }, [form]);

  const persistDraft = () => {
    try {
      const draftValues = form.getFieldsValue(true);
      localStorage.setItem(PRODUCT_CREATE_DRAFT_KEY, JSON.stringify(draftValues));
    } catch (error) {
      console.error('Persist product draft error:', error);
    }
  };

  /**
   * Скан штрих-кода заполняет карточку сам.
   *
   * Бэкенд ищет код в каталоге, затем в кеше, затем во внешних базах
   * (EAN-Search / ean13.info / barcode-list.ru) и возвращает название товара —
   * оператору остаётся только проставить цены.
   */
  const handleBarcodeLookup = async (event) => {
    // Сканер заканчивает скан нажатием Enter, а antd по Enter сабмитит форму —
    // карточка ещё пустая, поэтому вместо поиска оператор видел ошибки валидации.
    event?.preventDefault?.();

    const code = (event?.target?.value || '').trim();

    // Повторный blur по тому же коду не должен снова дёргать сервер.
    if (!code || code === lastLookedUpBarcode.current) return;
    lastLookedUpBarcode.current = code;

    try {
      const found = await lookupBarcode({ barcode: code }).unwrap();

      // Такой штрих-код уже есть в каталоге — второй раз заводить его не надо.
      message.warning(`Штрих-код уже у товара «${found.name}» — откройте его карточку`);
      setBarcodeSource('');
      return;
    } catch (error) {
      if (error?.status !== 404) {
        message.error('Не удалось проверить штрих-код');
        setBarcodeSource('');
        return;
      }

      const external = error?.data?.external;
      if (!external) {
        setBarcodeSource('');
        message.info('Штрих-код не найден во внешних базах — заполните название вручную');
        return;
      }

      // Название нашлось: подставляем его, артикул и фото, если поля ещё пустые.
      const current = form.getFieldsValue(['name', 'sku', 'image_url']);
      form.setFieldsValue({
        name: current.name || external.name,
        sku: current.sku || `EAN-${code.slice(-8)}`,
        image_url: current.image_url || external.image_url || '',
      });
      persistDraft();

      setBarcodeSource(external.source);
      const foundPhoto = !current.image_url && external.image_url ? ' (с фото)' : '';
      message.success(`Найдено в базе ${external.source}: ${external.name}${foundPhoto}`);
    }
  };

  const handleSubmit = async (values) => {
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
        image_url: values.image_url || '',
        initial_quantity: normalizeOptionalNumber(values.initial_quantity),
        packages: normalizePackages(values.packages),
      };

      await createProduct(productData).unwrap();
      localStorage.removeItem(PRODUCT_CREATE_DRAFT_KEY);
      message.success('Товар успешно создан');
      navigate('/products');
    } catch (error) {
      console.error('Create product error:', error);
      getApiErrorMessages(error, 'Ошибка при создании товара').forEach((text) =>
        message.error(text)
      );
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
        <Form
          form={form}
          initialValues={INITIAL_FORM_VALUES}
          onFinish={handleSubmit}
          onValuesChange={persistDraft}
          layout="vertical"
          className={styles.form}
        >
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
              <Form.Item
                name="sku"
                rules={[{ required: true, message: 'Пожалуйста, введите артикул' }]}
              >
                <Input placeholder="Артикул" />
              </Form.Item>
              {/* Скан или ввод штрих-кода + Enter: название подтянется из внешних баз
                  (EAN-Search / ean13.info / barcode-list.ru), заполнять вручную не нужно. */}
              <Form.Item
                name="barcode"
                extra={
                  barcodeSource
                    ? `Название подставлено из базы ${barcodeSource}`
                    : 'Отсканируйте штрих-код — название подставится автоматически'
                }
              >
                <Input
                  placeholder="Штрих-код"
                  onPressEnter={handleBarcodeLookup}
                  onBlur={handleBarcodeLookup}
                  suffix={
                    isLookingUp ? (
                      <Spin size="small" />
                    ) : (
                      <ScanLine size={16} className={styles.scanIcon} />
                    )
                  }
                />
              </Form.Item>
              <Form.Item name="category">
                <Select placeholder="Категория">
                  {categories.map((category) => (
                    <Select.Option key={category.id} value={category.id}>
                      {category.name}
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
              <Form.Item
                name="unit"
                rules={[{ required: true, message: 'Выберите единицу измерения' }]}
              >
                <Select placeholder="Единица измерения">
                  <Select.Option value="pcs">шт</Select.Option>
                  <Select.Option value="kg">кг</Select.Option>
                  <Select.Option value="l">л</Select.Option>
                  <Select.Option value="m">м</Select.Option>
                  <Select.Option value="m2">м2</Select.Option>
                  <Select.Option value="m3">м3</Select.Option>
                </Select>
              </Form.Item>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Цены и остатки</h3>
            <div className={styles.grid}>
              <Form.Item
                name="initial_quantity"
                extra="Сколько единиц уже есть на складе. Можно оставить 0 и принять позже."
                rules={[{ pattern: /^\d+(\.\d{1,2})?$/, message: 'Введите корректное количество' }]}
              >
                <Input type="number" placeholder="Начальный остаток" step="0.01" min="0" />
              </Form.Item>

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
              <Form.Item name="min_stock">
                <Input type="number" placeholder="Минимальный остаток" />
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
                className={styles.imageField}
                extra="Подставляется автоматически при скане штрих-кода. Можно вставить ссылку вручную."
              >
                <Input placeholder="Ссылка на фото (https://...)" allowClear />
              </Form.Item>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Описание</h3>
            <Form.Item name="description">
              <TextArea placeholder="Описание товара" rows={4} />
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
                        Продажа может идти в упаковках, но склад всегда считает остаток в базовой единице.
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
            <Button type="primary" htmlType="submit" loading={isLoading}>
              Создать товар
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/products')}
              disabled={isLoading}
            >
              Отмена
            </Button>
          </div>
        </Form>
      </Card>
    </div>
  );
};

export default ProductCreatePage;
