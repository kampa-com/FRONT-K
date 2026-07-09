import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Empty, InputNumber, Radio, Select, Spin, Tag, message } from 'antd';
import { ArrowLeft, PackageCheck, ScanLine } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui';
import { useLazyGetProductByBarcodeQuery } from '@/api/productApi';
import { useGetWarehousesQuery, useScanStockMutation } from '@/api/warehouseApi';
import { getRows } from '@/utils/apiList';
import styles from './StockScanPage.module.scss';

const StockScanPage = () => {
  const navigate = useNavigate();
  const barcodeRef = useRef(null);
  const qtyRef = useRef(null);

  const [warehouseId, setWarehouseId] = useState(null);
  const [barcode, setBarcode] = useState('');
  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [operation, setOperation] = useState('out');
  const [log, setLog] = useState([]);

  const { data: warehousesData, isLoading: warehousesLoading } = useGetWarehousesQuery({
    page_size: 100,
    is_active: true,
  });
  const warehouses = getRows(warehousesData);

  const [lookupBarcode, { isFetching: isLooking }] = useLazyGetProductByBarcodeQuery();
  const [scanStock, { isLoading: isApplying }] = useScanStockMutation();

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
      setQuantity(1);
      setTimeout(() => qtyRef.current?.focus(), 0);
    } catch (error) {
      if (error?.status === 404) {
        message.error('Товар с таким штрих-кодом не найден');
      } else {
        message.error('Ошибка при поиске товара');
      }
      setProduct(null);
      setTimeout(() => barcodeRef.current?.focus(), 0);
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
                <Radio.Group
                  value={operation}
                  onChange={(event) => setOperation(event.target.value)}
                  optionType="button"
                  buttonStyle="solid"
                  size="large"
                >
                  <Radio.Button value="out">Списание</Radio.Button>
                  <Radio.Button value="in">Приход</Radio.Button>
                </Radio.Group>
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
