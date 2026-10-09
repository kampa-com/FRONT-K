import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Card,
  Checkbox,
  Form,
  Input,
  InputNumber,
  Segmented,
  Select,
  Spin,
  Switch,
  message,
} from 'antd';
import {
  ArrowLeft,
  Barcode,
  Package,
  Plus,
  Printer,
  RefreshCw,
  ScanLine,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  useCreateProductMutation,
  useGenerateProductBarcodeMutation,
  useGetCategoriesQuery,
  useLazyGetProductByBarcodeQuery,
} from '@/api/productApi';
import { useGetWarehousesQuery } from '@/api/warehouseApi';
import { getRows } from '@/utils/apiList';
import { getApiErrorMessages } from '@/utils/apiError';
import {
  MAX_LABELS,
  describeLabelResult,
  labelsCountFor,
  printProductLabels,
} from '@/utils/labelPrint';
import styles from './ProductCreatePage.module.scss';

const { TextArea } = Input;
const PRODUCT_CREATE_DRAFT_KEY = 'product-create-draft';
const INITIAL_FORM_VALUES = {
  // Магазин одежды продаёт штуками; килограммы — для весового товара, их выбирают вручную.
  unit: 'pcs',
  barcode_mode: 'scan',
  print_labels: false,
  labels_count: 1,
  purchase_price: '0',
  min_stock: '0',
  initial_quantity: '0',
  packages: [],
};

const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;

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

const BARCODE_MODES = [
  {
    value: 'scan',
    label: (
      <span className={styles.modeLabel}>
        <ScanLine size={18} aria-hidden="true" />
        <span>Есть штрихкод</span>
      </span>
    ),
  },
  {
    value: 'generate',
    label: (
      <span className={styles.modeLabel}>
        <Wand2 size={18} aria-hidden="true" />
        <span>Создать штрихкод</span>
      </span>
    ),
  },
];

const ProductCreatePage = () => {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const hasRestoredDraft = useRef(false);
  // Из какой внешней базы пришло название — показываем это под полем штрих-кода
  const [barcodeSource, setBarcodeSource] = useState('');
  const lastLookedUpBarcode = useRef('');
  // Пока кассир сам не менял число этикеток, оно следует за количеством прихода.
  const labelsCountTouched = useRef(false);
  const [lookupBarcode, { isFetching: isLookingUp }] = useLazyGetProductByBarcodeQuery();
  const [generateBarcode, { isLoading: isGenerating }] = useGenerateProductBarcodeMutation();
  const [createProduct, { isLoading }] = useCreateProductMutation();
  const { data: categoriesData } = useGetCategoriesQuery({ page_size: 200 });
  const { data: warehousesData, isLoading: isLoadingWarehouses } = useGetWarehousesQuery({
    page_size: 200,
  });

  const categories = getRows(categoriesData);
  const warehouses = getRows(warehousesData);
  // Ссылка на фото: подставляется при скане штрих-кода или вводится вручную.
  const imageUrl = Form.useWatch('image_url', form);
  const barcodeMode = Form.useWatch('barcode_mode', form) || 'scan';
  const generatedBarcode = Form.useWatch('barcode', form);
  const printLabels = Form.useWatch('print_labels', form);
  const initialQuantity = Form.useWatch('initial_quantity', form);
  const isGenerateMode = barcodeMode === 'generate';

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

  // Число этикеток по умолчанию = сколько пришло: на каждую вещь своя наклейка.
  useEffect(() => {
    if (!isGenerateMode || labelsCountTouched.current) return;

    form.setFieldsValue({ labels_count: labelsCountFor(initialQuantity) });
  }, [initialQuantity, isGenerateMode, form]);

  const persistDraft = () => {
    try {
      const draftValues = form.getFieldsValue(true);
      localStorage.setItem(PRODUCT_CREATE_DRAFT_KEY, JSON.stringify(draftValues));
    } catch (error) {
      console.error('Persist product draft error:', error);
    }
  };

  /**
   * Просит у сервера свободный внутренний штрихкод и подставляет его в карточку.
   * Пока товар с этим кодом не сохранён, повторный запрос вернёт тот же код, поэтому при
   * явной проверке (notify) говорим, что произошло: код всё ещё свободен или выдан новый.
   */
  const requestGeneratedBarcode = async ({ notify = false } = {}) => {
    try {
      const previous = form.getFieldValue('barcode');
      const { barcode } = await generateBarcode().unwrap();

      form.setFieldsValue({ barcode });
      lastLookedUpBarcode.current = barcode;
      setBarcodeSource('');
      persistDraft();

      if (notify) {
        if (barcode === previous) {
          message.success('Код свободен — его можно использовать');
        } else {
          message.info(`Прежний код уже занят, выдан новый: ${barcode}`);
        }
      }
      return true;
    } catch (error) {
      console.error('Generate barcode error:', error);
      getApiErrorMessages(error, 'Не удалось создать штрихкод').forEach((text) =>
        message.error(text)
      );
      return false;
    }
  };

  const handleModeChange = async (mode) => {
    if (mode === 'generate') {
      form.setFieldsValue({ barcode_mode: 'generate', print_labels: true });
      const created = await requestGeneratedBarcode();

      if (!created) {
        form.setFieldsValue({ barcode_mode: 'scan', print_labels: false });
      }
    } else {
      // Сгенерированный код убираем: возвращаемся к сканированию настоящего.
      form.setFieldsValue({ barcode_mode: 'scan', barcode: '', print_labels: false });
      lastLookedUpBarcode.current = '';
    }

    persistDraft();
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

      const created = await createProduct(productData).unwrap();
      localStorage.removeItem(PRODUCT_CREATE_DRAFT_KEY);
      message.success('Товар успешно создан');

      // Этикетки печатаем после сохранения: товар уже создан, и сбой принтера его не отменяет.
      if (isGenerateMode && values.print_labels && productData.barcode) {
        const result = await printProductLabels({
          name: created?.name || productData.name,
          price: created?.selling_price || productData.selling_price,
          barcode: created?.barcode || productData.barcode,
          copies: values.labels_count,
        });
        const info = describeLabelResult(result);
        message[info.type](info.text);
      }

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
        <Button onClick={() => navigate('/products')} className={styles.backButton}>
          <ArrowLeft size={20} />
          Назад
        </Button>
      </div>

      <Card
        className={styles.card}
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
          <div className={`${styles.section} ${styles.barcodePanel}`}>
            <h3 className={styles.sectionTitle}>
              <Barcode size={20} aria-hidden="true" className={styles.sectionIcon} />
              Штрихкод
            </h3>

            <Form.Item name="barcode_mode" className={styles.modeItem}>
              <Segmented
                block
                size="large"
                options={BARCODE_MODES}
                onChange={handleModeChange}
                aria-label="Как получить штрихкод"
              />
            </Form.Item>

            {isGenerateMode ? (
              <div className={styles.generatedBlock}>
                {/* Скрытое поле держит значение для формы и черновика. */}
                <Form.Item
                  name="barcode"
                  hidden
                  rules={[{ required: true, message: 'Не удалось получить штрихкод' }]}
                >
                  <Input />
                </Form.Item>

                <div className={styles.generatedRow}>
                  <div>
                    <span className={styles.generatedLabel}>Штрихкод товара</span>
                    <output className={styles.generatedCode} aria-live="polite">
                      {isGenerating ? <Spin size="small" /> : generatedBarcode || '—'}
                    </output>
                  </div>
                  <Button
                    onClick={() => requestGeneratedBarcode({ notify: true })}
                    disabled={isGenerating}
                    title="Проверить, что код ещё свободен (если занят — выдаст новый)"
                  >
                    <RefreshCw size={16} />
                    Проверить код
                  </Button>
                </div>
                <p className={styles.sectionHint}>
                  Код создан автоматически и закреплён за этим товаром. Наклейте этикетку на вещь:
                  по ней товар находится на кассе и при инвентаризации.
                </p>

                <div className={styles.labelsRow}>
                  <Form.Item name="print_labels" valuePropName="checked" className={styles.labelsCheck}>
                    <Checkbox>
                      <span className={styles.checkLabel}>
                        <Printer size={16} aria-hidden="true" />
                        Напечатать этикетки после создания
                      </span>
                    </Checkbox>
                  </Form.Item>
                  {printLabels ? (
                    <Form.Item
                      name="labels_count"
                      label="Сколько этикеток"
                      className={styles.labelsCount}
                    >
                      <InputNumber
                        size="large"
                        min={1}
                        max={MAX_LABELS}
                        inputMode="numeric"
                        onChange={() => {
                          labelsCountTouched.current = true;
                        }}
                      />
                    </Form.Item>
                  ) : null}
                </div>
              </div>
            ) : (
              /* Скан или ввод штрих-кода + Enter: название подтянется из внешних баз
                  (EAN-Search / ean13.info / barcode-list.ru), заполнять вручную не нужно. */
              <Form.Item
                name="barcode"
                label="Штрихкод"
                extra={
                  barcodeSource
                    ? `Название подставлено из базы ${barcodeSource}`
                    : 'Отсканируйте штрихкод — название подставится автоматически. Нет штрихкода? Выберите «Создать штрихкод».'
                }
              >
                <Input
                  size="large"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Сканируйте штрихкод"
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
            )}
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Основная информация</h3>
            <div className={styles.grid}>
              <Form.Item
                name="name"
                label="Название"
                className={styles.fullWidth}
                rules={[{ required: true, message: 'Пожалуйста, введите название товара' }]}
              >
                <Input size="large" placeholder="Например: Футболка Basic белая, M" />
              </Form.Item>
              <Form.Item
                name="sku"
                label="Артикул"
                rules={[{ required: true, message: 'Пожалуйста, введите артикул' }]}
              >
                <Input size="large" placeholder="Артикул" />
              </Form.Item>
              <Form.Item name="category" label="Категория">
                <Select size="large" placeholder="Категория" allowClear>
                  {categories.map((category) => (
                    <Select.Option key={category.id} value={category.id}>
                      {category.name}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
              <Form.Item
                name="warehouse"
                label="Склад"
                rules={[{ required: true, message: 'Пожалуйста, выберите склад' }]}
              >
                <Select
                  size="large"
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
                label="Единица измерения"
                rules={[{ required: true, message: 'Выберите единицу измерения' }]}
              >
                <Select size="large" placeholder="Единица измерения">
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
            <div className={`${styles.grid} ${styles.gridThree}`}>
              <Form.Item
                name="initial_quantity"
                label="Сколько пришло"
                extra="Количество на складе сейчас. Можно оставить 0 и принять позже."
                rules={[{ pattern: MONEY_PATTERN, message: 'Введите корректное количество' }]}
              >
                <Input size="large" type="number" inputMode="decimal" step="1" min="0" />
              </Form.Item>
              <Form.Item
                name="selling_price"
                label="Цена продажи"
                rules={[
                  { required: true, message: 'Пожалуйста, введите цену продажи' },
                  { pattern: MONEY_PATTERN, message: 'Введите корректную цену' },
                ]}
              >
                <Input size="large" type="number" inputMode="decimal" step="0.01" min="0" />
              </Form.Item>
              <Form.Item
                name="purchase_price"
                label="Цена закупки"
                rules={[{ pattern: MONEY_PATTERN, message: 'Введите корректную цену' }]}
              >
                <Input size="large" type="number" inputMode="decimal" step="0.01" min="0" />
              </Form.Item>
              <Form.Item
                name="regional_price"
                label="Региональная цена"
                rules={[{ pattern: MONEY_PATTERN, message: 'Введите корректную цену' }]}
              >
                <Input size="large" type="number" inputMode="decimal" step="0.01" min="0" />
              </Form.Item>
              <Form.Item
                name="vip_price"
                label="VIP цена"
                rules={[{ pattern: MONEY_PATTERN, message: 'Введите корректную цену' }]}
              >
                <Input size="large" type="number" inputMode="decimal" step="0.01" min="0" />
              </Form.Item>
              <Form.Item name="min_stock" label="Минимальный остаток">
                <Input size="large" type="number" inputMode="decimal" min="0" />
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
                <Input size="large" placeholder="Ссылка на фото (https://...)" allowClear />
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
                          <Button
                            type="text"
                            danger
                            onClick={() => remove(field.name)}
                            aria-label={`Удалить упаковку ${field.name + 1}`}
                          >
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
            <Button type="primary" htmlType="submit" size="large" loading={isLoading}>
              {isGenerateMode && printLabels ? 'Создать и напечатать' : 'Создать товар'}
            </Button>
            <Button
              size="large"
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
