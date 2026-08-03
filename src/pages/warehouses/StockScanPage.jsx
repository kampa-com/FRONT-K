import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Checkbox, Empty, InputNumber, Segmented, Select, Spin, Tag, message } from 'antd';
import { ArrowLeft, PackageCheck, PackagePlus, ScanLine } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui';
import {
  useGetCategoriesQuery,
  useLazyGetProductByBarcodeQuery,
  useReceiveByBarcodeMutation,
} from '@/api/productApi';
import { useGetWarehousesQuery, useScanStockMutation } from '@/api/warehouseApi';
import { getRows } from '@/utils/apiList';
import styles from './StockScanPage.module.scss';

const EMPTY_DRAFT = {
  barcode: '',
  name: '',
  brand: '',
  source: '',
  cached: false,
  // Варианты названий из разных внешних баз: они часто расходятся,
  // поэтому выбор оставляем за кладовщиком, а не берём первый попавшийся.
  candidates: [],
  // Автоподставленное название нужно подтвердить: базы ошибаются,
  // а неверное имя потом расходится по всем накладным.
  nameChecked: false,
  purchase_price: null,
  selling_price: null,
  category: null,
};

// Бэкенд может отдать варианты по-разному: массивом, объектом или одним названием.
const collectCandidates = (external) => {
  const raw = external?.candidates || external?.matches || external?.results || [];
  const list = (Array.isArray(raw) ? raw : [raw])
    .map((item) => (typeof item === 'string' ? { name: item } : item))
    .filter((item) => item?.name);

  if (external?.name && !list.some((item) => item.name === external.name)) {
    list.unshift({ name: external.name, source: external.source, brand: external.brand });
  }

  return list.filter(
    (item, index) => list.findIndex((other) => other.name === item.name) === index
  );
};

const StockScanPage = () => {
  const navigate = useNavigate();
  const barcodeRef = useRef(null);
  const qtyRef = useRef(null);

  const [warehouseId, setWarehouseId] = useState(null);
  const [barcode, setBarcode] = useState('');
  const [product, setProduct] = useState(null);
  // Товара нет в каталоге: черновик карточки, название пришло из внешней базы
  const [draft, setDraft] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [operation, setOperation] = useState('out');
  const [log, setLog] = useState([]);

  const { data: warehousesData, isLoading: warehousesLoading } = useGetWarehousesQuery({
    page_size: 100,
    is_active: true,
  });
  const warehouses = getRows(warehousesData);

  const { data: categoriesData } = useGetCategoriesQuery({ page_size: 200, is_active: true });
  const categories = getRows(categoriesData);

  const [lookupBarcode, { isFetching: isLooking }] = useLazyGetProductByBarcodeQuery();
  const [scanStock, { isLoading: isApplying }] = useScanStockMutation();
  const [receiveByBarcode, { isLoading: isReceiving }] = useReceiveByBarcodeMutation();

  // Автоматически выбираем первый склад, если он один или ещё не выбран
  useEffect(() => {
    if (!warehouseId && warehouses.length) {
      setWarehouseId(warehouses[0].id);
    }
  }, [warehouses, warehouseId]);

  // Держим фокус на поле штрих-кода, чтобы сканер сразу «печатал» в него
  useEffect(() => {
    if (warehouseId && !product) {
      barcodeRef.current?.focus();
    }
  }, [warehouseId, product]);

  const currentStock = useMemo(() => {
    if (!product) return null;
    return (product.stock_by_warehouse || []).find((item) => item.warehouse === warehouseId) || null;
  }, [product, warehouseId]);

  const resetScan = () => {
    setProduct(null);
    setDraft(null);
    setBarcode('');
    setQuantity(1);
    setTimeout(() => barcodeRef.current?.focus(), 0);
  };

  const handleLookup = async () => {
    const code = barcode.trim();
    if (!code) return;
    if (!warehouseId) {
      message.warning('Сначала выберите склад');
      return;
    }

    try {
      const result = await lookupBarcode({ barcode: code, warehouse: warehouseId }).unwrap();
      setProduct(result);
      setDraft(null);
      setQuantity(1);
      setTimeout(() => qtyRef.current?.focus(), 0);
    } catch (error) {
      setProduct(null);

      // Товара нет в каталоге. Бэкенд спрашивает внешние базы штрих-кодов
      // (EAN-Search / ean13.info / barcode-list.ru) и возвращает название в error.data.external —
      // остаётся ввести количество и цены, а не заполнять карточку с нуля.
      if (error?.status === 404) {
        const external = error?.data?.external;
        const candidates = collectCandidates(external);
        setDraft({
          ...EMPTY_DRAFT,
          barcode: code,
          name: external?.name || '',
          brand: external?.brand || '',
          source: external?.source || '',
          cached: Boolean(external?.cached),
          candidates,
          // Своё название кладовщик вводит сам — подтверждать нечего
          nameChecked: !external?.name,
        });
        setQuantity(1);
        setOperation('in'); // новый товар можно только принять
        message.info(
          external
            ? `Товара нет в каталоге. Название подставлено из базы ${external.source} — проверьте его`
            : 'Товар не найден ни в каталоге, ни во внешних базах — введите название',
        );
      } else {
        setDraft(null);
        message.error('Ошибка при поиске товара');
      }

      setTimeout(() => barcodeRef.current?.focus(), 0);
    }
  };

  const handleReceiveNew = async () => {
    if (!draft) return;
    if (!draft.name.trim()) {
      message.warning('Введите название товара');
      return;
    }
    if (!draft.nameChecked) {
      message.warning('Подтвердите название: внешние базы штрих-кодов часто ошибаются');
      return;
    }
    if (draft.purchase_price == null || draft.selling_price == null) {
      message.warning('Укажите цену закупки и цену продажи');
      return;
    }
    if (!quantity || quantity <= 0) {
      message.warning('Введите количество больше нуля');
      return;
    }

    try {
      const response = await receiveByBarcode({
        barcode: draft.barcode,
        warehouse: warehouseId,
        quantity,
        name: draft.name.trim(),
        purchase_price: draft.purchase_price,
        selling_price: draft.selling_price,
        category: draft.category || undefined,
      }).unwrap();

      message.success(`Товар заведён и принят: ${response.product?.name}`);

      setLog((prev) =>
        [
          {
            key: `${Date.now()}-${response.product?.id}`,
            name: response.product?.name,
            operation: 'in',
            quantity: response.received_quantity,
            unit: response.product?.unit_display || '',
            stock: response.stock_quantity,
          },
          ...prev,
        ].slice(0, 20),
      );

      resetScan();
    } catch (error) {
      const data = error?.data || {};
      const detail =
        data.detail || data.name?.[0] || data.purchase_price?.[0] || data.quantity?.[0] || data.warehouse?.[0];
      message.error(detail || 'Не удалось принять товар');
    }
  };

  const handleApply = async () => {
    if (!product) return;
    if (!quantity || quantity <= 0) {
      message.warning('Введите количество больше нуля');
      return;
    }

    try {
      const response = await scanStock({
        barcode: product.matched_barcode || barcode.trim(),
        warehouse: warehouseId,
        quantity,
        operation,
      }).unwrap();

      const newQty = response?.stock?.quantity;
      message.success(
        `${operation === 'out' ? 'Списано' : 'Оприходовано'}: ${response.base_quantity} ${
          product.unit_display || ''
        }. Остаток: ${newQty}`,
      );

      setLog((prev) =>
        [
          {
            key: `${Date.now()}-${product.id}`,
            name: product.name,
            operation,
            quantity: response.base_quantity,
            unit: product.unit_display || '',
            stock: newQty,
          },
          ...prev,
        ].slice(0, 20),
      );

      resetScan();
    } catch (error) {
      const detail = error?.data?.detail || error?.data?.barcode?.[0];
      message.error(detail || 'Ошибка при обновлении остатка');
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Button variant="ghost" onClick={() => navigate('/warehouses')}>
          <ArrowLeft size={20} />
          Назад
        </Button>
        <div className={styles.titleSection}>
          <ScanLine className={styles.icon} />
          <h1 className={styles.title}>Сканирование штрих-кодов</h1>
        </div>
      </div>

      {warehousesLoading ? (
        <Card>
          <div className={styles.centered}>
            <Spin size="large" />
          </div>
        </Card>
      ) : warehouses.length === 0 ? (
        <Card>
          <Empty description="Нет доступных складов" />
        </Card>
      ) : (
        <div className={styles.layout}>
          <Card title="Сканер">
            <div className={styles.scanner}>
              <div className={styles.field}>
                <label className={styles.label}>Склад</label>
                <Select
                  value={warehouseId}
                  onChange={setWarehouseId}
                  options={warehouses.map((warehouse) => ({
                    value: warehouse.id,
                    label: warehouse.name,
                  }))}
                  placeholder="Выберите склад"
                  size="large"
                  style={{ width: '100%' }}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label}>Операция</label>
                <Segmented
                  block
                  value={operation}
                  onChange={(value) => setOperation(value)}
                  size="large"
                  options={[
                    { label: 'Списание', value: 'out' },
                    { label: 'Приход', value: 'in' },
                  ]}
                />
              </div>

              <Input
                ref={barcodeRef}
                label="Штрих-код (отсканируйте или введите)"
                value={barcode}
                onChange={(event) => setBarcode(event.target.value)}
                onPressEnter={handleLookup}
                disabled={!warehouseId}
                allowClear
                suffix={isLooking ? <Spin size="small" /> : <ScanLine size={16} />}
              />

              <Button onClick={handleLookup} disabled={!barcode.trim() || isLooking} loading={isLooking}>
                Найти товар
              </Button>
            </div>
          </Card>

          <Card title="Товар">
            {isLooking ? (
              <div className={styles.centered}>
                <Spin />
              </div>
            ) : draft ? (
              /* Штрих-кода нет в каталоге: заводим товар прямо здесь.
                 Название уже подставлено из внешней базы — нужны цены и количество. */
              <div className={styles.product}>
                <div className={styles.productHead}>
                  <PackagePlus className={styles.productIcon} />
                  <div>
                    <div className={styles.productName}>Новый товар</div>
                    <div className={styles.productMeta}>Штрих-код: {draft.barcode}</div>
                  </div>
                </div>

                {draft.source ? (
                  <Tag color="warning">
                    Название из базы {draft.source}
                    {draft.cached ? ' (из кеша)' : ''}
                    {draft.brand ? ` · ${draft.brand}` : ''} — проверьте
                  </Tag>
                ) : (
                  <Tag color="orange">Во внешних базах не найден — введите название вручную</Tag>
                )}

                <Input
                  label="Название товара"
                  value={draft.name}
                  onChange={(event) =>
                    // Правка вручную = кладовщик название уже проверил
                    setDraft({ ...draft, name: event.target.value, nameChecked: true })
                  }
                  placeholder="Название из внешней базы"
                />

                {draft.candidates.length > 1 && (
                  <div className={styles.candidates}>
                    <span className={styles.candidatesLabel}>
                      Базы дали разные названия — выберите верное:
                    </span>
                    <div className={styles.candidateList}>
                      {draft.candidates.map((candidate) => (
                        <button
                          key={candidate.name}
                          type="button"
                          className={`${styles.candidate} ${
                            candidate.name === draft.name ? styles.candidateActive : ''
                          }`}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              name: candidate.name,
                              brand: candidate.brand || draft.brand,
                              source: candidate.source || draft.source,
                              nameChecked: true,
                            })
                          }
                        >
                          {candidate.name}
                          {candidate.source ? (
                            <span className={styles.candidateSource}>{candidate.source}</span>
                          ) : null}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {draft.source ? (
                  <Checkbox
                    checked={draft.nameChecked}
                    onChange={(event) => setDraft({ ...draft, nameChecked: event.target.checked })}
                  >
                    Название верное — завести товар с ним
                  </Checkbox>
                ) : null}

                <div className={styles.field}>
                  <label className={styles.label}>Категория</label>
                  <Select
                    value={draft.category}
                    onChange={(value) => setDraft({ ...draft, category: value })}
                    options={categories.map((category) => ({
                      value: category.id,
                      label: category.name,
                    }))}
                    placeholder="Без категории"
                    allowClear
                    size="large"
                    style={{ width: '100%' }}
                  />
                </div>

                <div className={styles.field}>
                  <label className={styles.label}>Цена закупки</label>
                  <InputNumber
                    value={draft.purchase_price}
                    onChange={(value) => setDraft({ ...draft, purchase_price: value })}
                    min={0}
                    step={1}
                    size="large"
                    style={{ width: '100%' }}
                  />
                </div>

                <div className={styles.field}>
                  <label className={styles.label}>Цена продажи</label>
                  <InputNumber
                    value={draft.selling_price}
                    onChange={(value) => setDraft({ ...draft, selling_price: value })}
                    min={0}
                    step={1}
                    size="large"
                    style={{ width: '100%' }}
                  />
                </div>

                <div className={styles.field}>
                  <label className={styles.label}>Количество (сколько принять)</label>
                  <InputNumber
                    ref={qtyRef}
                    value={quantity}
                    onChange={(value) => setQuantity(value)}
                    onPressEnter={handleReceiveNew}
                    min={0}
                    step={1}
                    size="large"
                    style={{ width: '100%' }}
                  />
                </div>

                <div className={styles.actions}>
                  <Button
                    onClick={handleReceiveNew}
                    loading={isReceiving}
                    disabled={isReceiving || !draft.nameChecked}
                  >
                    Завести и принять на склад
                  </Button>
                  <Button variant="outline" onClick={resetScan} disabled={isReceiving}>
                    Отмена
                  </Button>
                </div>
              </div>
            ) : !product ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Отсканируйте штрих-код, чтобы увидеть товар"
              />
            ) : (
              <div className={styles.product}>
                <div className={styles.productHead}>
                  <PackageCheck className={styles.productIcon} />
                  <div>
                    <div className={styles.productName}>{product.name}</div>
                    <div className={styles.productMeta}>
                      {product.sku ? `Артикул: ${product.sku} · ` : ''}
                      Штрих-код: {product.matched_barcode}
                    </div>
                  </div>
                </div>

                {product.matched === 'package' && product.matched_package && (
                  <Tag color="blue">
                    Упаковка «{product.matched_package.name}» = {product.matched_package.units_count}{' '}
                    {product.unit_display || 'ед.'}
                  </Tag>
                )}

                <div className={styles.stockRow}>
                  <span>Остаток на складе</span>
                  <strong>
                    {currentStock ? currentStock.quantity : 0} {product.unit_display || ''}
                  </strong>
                </div>

                <div className={styles.field}>
                  <label className={styles.label}>
                    Количество{product.matched === 'package' ? ' (упаковок)' : ` (${product.unit_display || 'ед.'})`}
                  </label>
                  <InputNumber
                    ref={qtyRef}
                    value={quantity}
                    onChange={(value) => setQuantity(value)}
                    onPressEnter={handleApply}
                    min={0}
                    step={1}
                    size="large"
                    style={{ width: '100%' }}
                  />
                </div>

                <div className={styles.actions}>
                  <Button
                    variant={operation === 'out' ? 'destructive' : 'primary'}
                    onClick={handleApply}
                    loading={isApplying}
                    disabled={isApplying}
                  >
                    {operation === 'out' ? 'Списать со склада' : 'Оприходовать на склад'}
                  </Button>
                  <Button variant="outline" onClick={resetScan} disabled={isApplying}>
                    Отмена
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {log.length > 0 && (
        <Card title="История за сессию">
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Товар</th>
                  <th>Операция</th>
                  <th>Количество</th>
                  <th>Остаток после</th>
                </tr>
              </thead>
              <tbody>
                {log.map((entry) => (
                  <tr key={entry.key}>
                    <td>{entry.name}</td>
                    <td>
                      <Tag color={entry.operation === 'out' ? 'red' : 'green'}>
                        {entry.operation === 'out' ? 'Списание' : 'Приход'}
                      </Tag>
                    </td>
                    <td>
                      {entry.quantity} {entry.unit}
                    </td>
                    <td>
                      {entry.stock} {entry.unit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};

export default StockScanPage;
