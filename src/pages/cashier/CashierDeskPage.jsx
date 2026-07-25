import { useEffect, useMemo, useRef, useState } from 'react';
import { Empty, InputNumber, Segmented, Select, Spin, message } from 'antd';
import { Package, Receipt, ScanLine, Trash2 } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui';
import { useLazyGetProductByBarcodeQuery } from '@/api/productApi';
import { useCreateSaleMutation } from '@/api/saleApi';
import { useGetWarehousesQuery } from '@/api/warehouseApi';
import { getRows } from '@/utils/apiList';
import styles from './CashierDeskPage.module.scss';

/**
 * Касса: кассир сканирует товары в чек и пробивает продажу.
 *
 * Чек уходит как розничная продажа; бэкенд сам проставляет кассира (Sale.cashier),
 * поэтому выручку потом можно свести по человеку за прилавком.
 */
const CashierDeskPage = () => {
  const barcodeRef = useRef(null);

  const [warehouseId, setWarehouseId] = useState(null);
  const [barcode, setBarcode] = useState('');
  const [items, setItems] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [paymentType, setPaymentType] = useState('cash');
  // Сколько наличных дал покупатель — из этого считаем сдачу.
  const [cashReceived, setCashReceived] = useState(null);

  const { data: warehousesData, isLoading: warehousesLoading } = useGetWarehousesQuery({
    page_size: 100,
    is_active: true,
  });
  const warehouses = getRows(warehousesData);

  const [lookupBarcode, { isFetching: isLooking }] = useLazyGetProductByBarcodeQuery();
  const [createSale, { isLoading: isSubmitting }] = useCreateSaleMutation();

  useEffect(() => {
    if (!warehouseId && warehouses.length) {
      setWarehouseId(warehouses[0].id);
    }
  }, [warehouses, warehouseId]);

  // Сканер «печатает» в активное поле — держим фокус на штрих-коде.
  const focusBarcode = () => barcodeRef.current?.focus?.();

  useEffect(() => {
    focusBarcode();
  }, []);

  const total = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0),
    [items]
  );

  const isCash = paymentType === 'cash';
  // Сдача появляется, только когда денег дали не меньше суммы чека.
  const change = isCash && cashReceived != null ? Number(cashReceived) - total : null;
  const isCashShort = isCash && cashReceived != null && Number(cashReceived) < total;

  const addToReceipt = (product) => {
    setItems((current) => {
      const existing = current.find((item) => item.product === product.id);

      // Тот же товар сканируют дважды — это ещё одна штука, а не вторая строка чека.
      if (existing) {
        return current.map((item) =>
          item.product === product.id ? { ...item, quantity: Number(item.quantity) + 1 } : item
        );
      }

      return [
        ...current,
        {
          product: product.id,
          name: product.name,
          price: Number(product.selling_price ?? 0),
          quantity: 1,
          available: product.total_stock,
          // Загруженный файл важнее ссылки: он свой, а внешняя картинка
          // может отвалиться вместе с чужим сайтом.
          image: product.image || product.image_url || '',
        },
      ];
    });
  };

  const handleScan = async (event) => {
    // Сканер завершает скан Enter'ом — не даём ему сабмитить форму.
    event?.preventDefault?.();

    const code = barcode.trim();
    if (!code) return;

    if (!warehouseId) {
      message.warning('Сначала выберите склад');
      return;
    }

    try {
      const product = await lookupBarcode({ barcode: code, warehouse: warehouseId }).unwrap();
      addToReceipt(product);
      setBarcode('');
    } catch (error) {
      if (error?.status === 404) {
        message.error(`Товар со штрих-кодом ${code} не найден — заведите карточку`);
      } else {
        message.error('Не удалось найти товар');
      }
      setBarcode('');
    } finally {
      focusBarcode();
    }
  };

  const updateQuantity = (productId, quantity) => {
    setItems((current) =>
      current.map((item) => (item.product === productId ? { ...item, quantity } : item))
    );
  };

  const removeItem = (productId) => {
    setItems((current) => current.filter((item) => item.product !== productId));
    focusBarcode();
  };

  const resetReceipt = () => {
    setItems([]);
    setCustomerName('');
    setPaymentType('cash');
    setCashReceived(null);
    setBarcode('');
    focusBarcode();
  };

  const handleSubmit = async () => {
    if (!warehouseId) {
      message.warning('Выберите склад');
      return;
    }

    if (!items.length) {
      message.warning('Чек пустой — отсканируйте товар');
      return;
    }

    const invalidItem = items.find((item) => !Number(item.quantity) || Number(item.quantity) <= 0);
    if (invalidItem) {
      message.warning(`Укажите количество для «${invalidItem.name}»`);
      return;
    }

    if (isCashShort) {
      message.warning('Полученных денег меньше суммы чека');
      return;
    }

    try {
      const sale = await createSale({
        date: new Date().toISOString().slice(0, 10),
        warehouse: warehouseId,
        sale_type: 'retail',
        payment_type: paymentType,
        // Отправляем только при наличных: по карте и переводу сдачи не бывает.
        ...(isCash && cashReceived != null ? { cash_received: String(cashReceived) } : {}),
        retail_customer_name: customerName.trim(),
        items: items.map((item) => ({
          product: item.product,
          quantity: String(item.quantity),
          price: String(item.price),
        })),
      }).unwrap();

      const changeDue = Number(sale.change_due ?? 0);
      message.success(
        changeDue > 0
          ? `Чек ${sale.number} на ${Number(sale.total_amount).toFixed(2)} — сдача ${changeDue.toFixed(2)}`
          : `Чек ${sale.number} пробит на сумму ${Number(sale.total_amount).toFixed(2)}`
      );
      resetReceipt();
    } catch (error) {
      const detail =
        error?.data?.detail ||
        error?.data?.cash_received?.[0] ||
        error?.data?.message ||
        'Не удалось пробить чек — проверьте остатки на складе';
      message.error(detail);
    }
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.titleSection}>
          <Receipt size={24} className={styles.icon} />
          <h1 className={styles.title}>Касса</h1>
        </div>

        <Select
          className={styles.warehouseSelect}
          placeholder="Склад"
          value={warehouseId}
          onChange={setWarehouseId}
          loading={warehousesLoading}
          // Пустой список складов — не «нет данных», а рабочая проблема:
          // без склада касса не пробьёт ни одного чека.
          notFoundContent={
            warehousesLoading ? <Spin size="small" /> : 'Складов нет — обратитесь к администратору'
          }
          options={warehouses.map((warehouse) => ({
            value: warehouse.id,
            label: warehouse.name,
          }))}
        />
      </header>

      <Card className={styles.scanCard}>
        <Input
          ref={barcodeRef}
          label="Отсканируйте штрих-код товара"
          value={barcode}
          placeholder="Штрих-код"
          autoComplete="off"
          onChange={(event) => setBarcode(event.target.value)}
          onPressEnter={handleScan}
          suffix={isLooking ? <Spin size="small" /> : <ScanLine size={16} />}
        />
      </Card>

      <Card className={styles.receiptCard} title="Чек">
        {items.length === 0 ? (
          <Empty description="Чек пустой — отсканируйте товар" />
        ) : (
          <ul className={styles.items}>
            {items.map((item) => (
              <li key={item.product} className={styles.item}>
                {item.image ? (
                  <img
                    className={styles.itemImage}
                    src={item.image}
                    alt=""
                    loading="lazy"
                    // Битая ссылка не должна оставлять рваную вёрстку —
                    // молча показываем заглушку вместо «сломанной картинки».
                    onError={(event) => {
                      event.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  <div className={styles.itemImagePlaceholder} aria-hidden="true">
                    <Package size={18} />
                  </div>
                )}

                <div className={styles.itemInfo}>
                  <span className={styles.itemName}>{item.name}</span>
                  <span className={styles.itemPrice}>{Number(item.price).toFixed(2)} × </span>
                </div>

                <InputNumber
                  className={styles.itemQuantity}
                  min={0.01}
                  step={1}
                  value={item.quantity}
                  onChange={(value) => updateQuantity(item.product, value)}
                  aria-label={`Количество: ${item.name}`}
                />

                <span className={styles.itemTotal}>
                  {(Number(item.price) * Number(item.quantity || 0)).toFixed(2)}
                </span>

                <Button
                  variant="ghost"
                  danger
                  icon={<Trash2 size={16} />}
                  onClick={() => removeItem(item.product)}
                  aria-label={`Убрать из чека: ${item.name}`}
                />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className={styles.payCard}>
        <div className={styles.payRow}>
          <span className={styles.payLabel}>Оплата</span>
          <Segmented
            value={paymentType}
            onChange={(value) => {
              setPaymentType(value);
              // Ушли с наличных — сдача больше не при чём.
              setCashReceived(null);
            }}
            size="large"
            options={[
              { label: 'Наличные', value: 'cash' },
              { label: 'Карта', value: 'card' },
              { label: 'Перевод', value: 'transfer' },
            ]}
          />
        </div>

        <div className={styles.payRow}>
          <span className={styles.payLabel}>Покупатель</span>
          <Input
            value={customerName}
            placeholder="Имя (необязательно)"
            onChange={(event) => setCustomerName(event.target.value)}
          />
        </div>

        <div className={styles.totalRow}>
          <span className={styles.totalLabel}>К оплате</span>
          <strong className={styles.total}>{total.toFixed(2)}</strong>
        </div>

        {isCash && (
          <>
            <div className={styles.payRow}>
              <span className={styles.payLabel}>Получено</span>
              <InputNumber
                className={styles.cashInput}
                min={0}
                step={10}
                value={cashReceived}
                placeholder="Сколько дал покупатель"
                onChange={setCashReceived}
                status={isCashShort ? 'error' : undefined}
                aria-label="Получено наличными"
              />
            </div>

            {/* Быстрые кнопки: у кассира обычно дают круглыми купюрами. */}
            <div className={styles.quickCash}>
              {[100, 200, 500, 1000, 5000].map((sum) => (
                <Button
                  key={sum}
                  variant="secondary"
                  size="sm"
                  onClick={() => setCashReceived(sum)}
                >
                  {sum}
                </Button>
              ))}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCashReceived(Number(total.toFixed(2)))}
                disabled={!items.length}
              >
                Без сдачи
              </Button>
            </div>

            {isCashShort ? (
              <div className={`${styles.changeRow} ${styles.changeShort}`}>
                <span>Не хватает</span>
                <strong>{(total - Number(cashReceived)).toFixed(2)}</strong>
              </div>
            ) : change != null ? (
              <div className={styles.changeRow}>
                <span>Сдача</span>
                <strong className={styles.change}>{change.toFixed(2)}</strong>
              </div>
            ) : null}
          </>
        )}

        <div className={styles.actions}>
          <Button variant="secondary" onClick={resetReceipt} disabled={isSubmitting || !items.length}>
            Очистить
          </Button>
          <Button
            variant="primary"
            size="lg"
            className={styles.submitButton}
            loading={isSubmitting}
            disabled={!items.length || isCashShort}
            onClick={handleSubmit}
          >
            Пробить чек
          </Button>
        </div>
      </Card>
    </div>
  );
};

export default CashierDeskPage;
