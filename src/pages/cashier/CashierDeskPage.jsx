import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { Empty, InputNumber, Select, Spin, Segmented, message } from 'antd';
import { ScanLine, Trash2, Plus, Minus, Banknote, Search, Coins, DollarSign, QrCode } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui';
import { useLazyGetProductByBarcodeQuery, useGetProductsQuery } from '@/api/productApi';
import { useCreateSaleMutation, usePaySaleMutation } from '@/api/saleApi';
import { useGetCurrentShiftQuery } from '@/api/financeApi';
import ReceiptPrintControls from '@/components/features/ReceiptPrintControls';
import { useReceiptPrinter } from '@/components/features/ReceiptPrinter';
import { isDesktopApp } from '@/utils/desktopApp';
import { ROUTES } from '@/constants';
import { RECEIPT_CHARS, buildTestReceipt } from '@/utils/receiptPrintSettings';
import OpenShiftOverlay from '@/components/features/OpenShiftOverlay';
import ShiftControlPanel from '@/components/features/ShiftControlPanel';
import CashOperationModal from '@/components/features/CashOperationModal';
import ShiftReportModal from '@/components/features/ShiftReportModal';
import { getRows } from '@/utils/apiList';
import { showApiErrors } from '@/pages/sales/saleWorkflow';
import styles from './CashierDeskPage.module.scss';

const CASH_BILLS = [100, 200, 500, 1000, 2000, 5000];

// Копейка: с ней сравниваем деньги, потому что 10.10 * 3 в double даёт
// 30.299999999999997, а в чеке напечатано 30.30.
const MONEY_EPSILON = 0.005;

// Способ оплаты чека -> метод платежа для /pay/.
const PAYMENT_METHOD_BY_TYPE = {
  cash: 'cash',
  bank_transfer: 'bank_transfer',
  qr_mbank: 'qr_mbank',
};

/**
 * Цена из карточки товара в число.
 *
 * Возвращает null, если разобрать нельзя: бэкенд иногда отдаёт строку с
 * разделителем разрядов ("1 200.00"), и Number() давал NaN. Раньше этот NaN
 * доезжал до чека («NaN KGS»), а кнопка «ПРОБИТЬ ЧЕК» оставалась активной —
 * на сервер уходил amount: "NaN".
 */
const parsePrice = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const formatMoney = (value) => (Number.isFinite(value) ? value.toFixed(2) : '—');

/**
 * Касса: удобный POS-терминал с быстрым сканированием, выбором оплаты,
 * горячими клавишами и калькулятором сдачи.
 */
const CashierDeskPage = () => {
  const barcodeRef = useRef(null);

  const [barcode, setBarcode] = useState('');
  const [items, setItems] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [paymentType, setPaymentType] = useState('cash');
  const [receivedAmount, setReceivedAmount] = useState('');
  const [productSearch, setProductSearch] = useState('');
  // Печать чека в браузере: текст приходит с сервера в ответе оплаты.
  const { printReceipt, printer } = useReceiptPrinter();
  const [lastReceiptText, setLastReceiptText] = useState('');
  // Скидка на весь чек в сомах — кассир вводит сам.
  const [discountInput, setDiscountInput] = useState('');

  // Сообщает кассиру, как ушёл чек: напрямую на принтер или через окно браузера.
  const printAndNotify = useCallback(
    async (text) => {
      const via = await printReceipt(text);
      if (via === 'agent') {
        message.success('Чек напечатан');
      } else if (via === 'browser') {
        // Сообщение antd рисуется вне роутера, поэтому обычная ссылка, а не <Link>.
        message.warning({
          content: isDesktopApp() ? (
            'Агент печати не запущен — чек отправлен через браузер'
          ) : (
            <span>
              Агент печати не запущен — чек отправлен через браузер.{' '}
              <a href={ROUTES.DESKTOP_APP}>Установите приложение КАМПА</a> — печать заработает сразу.
            </span>
          ),
          duration: 6,
        });
      }
    },
    [printReceipt]
  );

  // Продажа, которая уже создана на сервере, но ещё не оплачена. Чек — это два
  // запроса (createSale -> /pay/), и падение второго оставляло на бэкенде
  // документ on_credit со списанным товаром: повторное нажатие плодило дубль.
  const pendingSaleRef = useRef(null);
  // Флаг «запрос в полёте» держим в ref, а не только в isSubmitting/isPaying:
  // между двумя мутациями оба флага успевают стать false.
  const submitInFlightRef = useRef(false);

  // Кассовые смены и составная оплата
  const { data: currentShiftData, isLoading: isLoadingShift, refetch: refetchShift } = useGetCurrentShiftQuery();
  const [paySale, { isLoading: isPaying }] = usePaySaleMutation();

  const [isCashOpOpen, setIsCashOpOpen] = useState(false);
  const [isShiftReportOpen, setIsShiftReportOpen] = useState(false);
  const [reportType, setReportType] = useState('x');

  const [mixedAmounts, setMixedAmounts] = useState({
    cash: '',
    qr_kaspi: '',
    qr_mbank: '',
    card_visa: '',
    elcart: '',
    bank_transfer: '',
  });

  const activeShift = currentShiftData && currentShiftData.id ? currentShiftData : null;

  const { data: productsData, isLoading: isSearchingProducts } = useGetProductsQuery(
    { page_size: 20, search: productSearch.trim() },
    { skip: !productSearch.trim() }
  );
  const searchProducts = getRows(productsData);

  const [lookupBarcode, { isFetching: isLooking }] = useLazyGetProductByBarcodeQuery();
  const [createSale, { isLoading: isSubmitting }] = useCreateSaleMutation();

  // Сканер «печатает» в активное поле — держим фокус на штрих-коде.
  const focusBarcode = () => barcodeRef.current?.focus?.();

  useEffect(() => {
    focusBarcode();
  }, []);

  // Позиция с неразобранной ценой блокирует чек целиком: молча считать её
  // нулём — значит отпустить товар бесплатно.
  const hasInvalidPrice = useMemo(
    () => items.some((item) => !Number.isFinite(item.price)),
    [items]
  );

  const subtotal = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0),
        0
      ),
    [items]
  );

  const discountValue = Number(String(discountInput).replace(',', '.')) || 0;
  const discountError =
    discountValue < 0
      ? 'Скидка не может быть отрицательной'
      : discountValue > subtotal + MONEY_EPSILON && items.length
        ? 'Скидка больше суммы чека'
        : '';
  const discount = discountError ? 0 : Math.round(discountValue * 100) / 100;
  const total = useMemo(() => Math.max(0, Math.round((subtotal - discount) * 100) / 100), [subtotal, discount]);

  const totalMixedPaid = useMemo(() => {
    return Object.values(mixedAmounts).reduce((sum, val) => sum + (parseFloat(val) || 0), 0);
  }, [mixedAmounts]);

  const remainingMixed = useMemo(() => {
    return Math.max(0, total - totalMixedPaid);
  }, [total, totalMixedPaid]);

  const changeAmount = useMemo(() => {
    if (paymentType !== 'cash' || !receivedAmount) return 0;
    const received = Number(receivedAmount) || 0;
    return Math.max(0, received - total);
  }, [paymentType, receivedAmount, total]);

  const isShortPayment = useMemo(() => {
    if (paymentType !== 'cash' || !receivedAmount) return false;
    const received = Number(receivedAmount) || 0;
    // Без допуска ввод ровно той суммы, что напечатана в чеке, считался
    // недоплатой и блокировал кнопку.
    return received < total - MONEY_EPSILON;
  }, [paymentType, receivedAmount, total]);

  const addToReceipt = (product) => {
    setItems((current) => {
      const existing = current.find((item) => item.product === product.id);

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
          price: parsePrice(product.selling_price),
          quantity: 1,
          available: product.total_stock,
        },
      ];
    });
  };

  const handleScan = async (event) => {
    event?.preventDefault?.();

    const code = barcode.trim();
    if (!code) return;

    try {
      const product = await lookupBarcode({ barcode: code }).unwrap();
      if (parsePrice(product.selling_price) === null) {
        message.error(`У товара «${product.name}» некорректная цена — исправьте карточку`);
      }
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
    const qty = Number(quantity) || 0;
    if (qty <= 0) {
      removeItem(productId);
      return;
    }
    setItems((current) =>
      current.map((item) => (item.product === productId ? { ...item, quantity: qty } : item))
    );
  };

  const adjustQuantity = (productId, delta) => {
    setItems((current) =>
      current
          .map((item) => {
            if (item.product === productId) {
              const nextQty = Math.max(0, Number(item.quantity) + delta);
              return { ...item, quantity: nextQty };
            }
            return item;
          })
          .filter((item) => item.quantity > 0)
    );
    focusBarcode();
  };

  const removeItem = (productId) => {
    setItems((current) => current.filter((item) => item.product !== productId));
    focusBarcode();
  };

  const resetReceipt = useCallback(() => {
    pendingSaleRef.current = null;
    setItems([]);
    setCustomerName('');
    setBarcode('');
    setReceivedAmount('');
    setDiscountInput('');
    setMixedAmounts({
      cash: '',
      qr_kaspi: '',
      qr_mbank: '',
      card_visa: '',
      elcart: '',
      bank_transfer: '',
    });
    focusBarcode();
  }, []);

  const handleSubmit = useCallback(async () => {
    if (submitInFlightRef.current) {
      return;
    }

    if (!activeShift) {
      message.warning('Необходимо открыть кассовую смену для проведения продаж!');
      return;
    }

    if (!items.length) {
      message.warning('Чек пустой — отсканируйте товар');
      return;
    }

    if (hasInvalidPrice) {
      message.warning('В чеке есть позиция с некорректной ценой — удалите её или исправьте карточку товара');
      return;
    }

    const invalidItem = items.find((item) => !Number(item.quantity) || Number(item.quantity) <= 0);
    if (invalidItem) {
      message.warning(`Укажите количество для «${invalidItem.name}»`);
      return;
    }

    if (discountError) {
      message.warning(discountError);
      return;
    }

    if (paymentType === 'mixed' && Math.abs(totalMixedPaid - total) > 0.01) {
      message.warning(`Сумма составной оплаты (${totalMixedPaid.toFixed(2)} KGS) должна быть равна сумме чека (${total.toFixed(2)} KGS)`);
      return;
    }

    submitInFlightRef.current = true;

    try {
      // 1. Создать продажу как on_credit = true ( completed, но paid_amount = 0 )
      const payload = {
        date: new Date().toISOString().slice(0, 10),
        sale_type: 'retail',
        on_credit: true,
        items: items.map((item) => ({
          product: item.product,
          quantity: String(item.quantity),
          price: String(item.price),
        })),
      };

      if (customerName.trim()) {
        payload.retail_customer_name = customerName.trim();
      }

      if (discount > 0) {
        payload.discount_amount = discount.toFixed(2);
      }

      // Если предыдущая попытка упала уже после создания продажи — доплачиваем
      // её, а не создаём вторую.
      const sale = pendingSaleRef.current || (await createSale(payload).unwrap());
      pendingSaleRef.current = sale;

      // 2. Сформировать массив платежей для эндпоинта /pay/
      let payments = [];
      if (paymentType === 'mixed') {
        payments = Object.entries(mixedAmounts)
          .filter(([, val]) => parseFloat(val) > 0)
          .map(([method, val]) => ({
            method,
            amount: parseFloat(val).toFixed(2),
            cashbox: activeShift.cashbox,
          }));
      } else {
        payments = [{
          method: PAYMENT_METHOD_BY_TYPE[paymentType] || 'cash',
          amount: total.toFixed(2),
          cashbox: activeShift.cashbox,
        }];
      }

      const paid = await paySale({
        id: sale.id,
        payments,
        complete_sale: true,
        shift: activeShift.id,
        receipt_width: RECEIPT_CHARS,
      }).unwrap();

      if (paid?.receipt_text) {
        setLastReceiptText(paid.receipt_text);
        // Печать не задерживает кассу: ждём только ответа агента, не самой бумаги.
        printAndNotify(paid.receipt_text);
      }

      const changeNotice = (paymentType === 'cash' && changeAmount > 0) ? ` (Сдача: ${changeAmount.toFixed(2)} KGS)` : '';
      message.success(`Чек ${sale.number} успешно пробит на сумму ${total.toFixed(2)} KGS${changeNotice}`);
      resetReceipt();
    } catch (error) {
      console.error('Create retail sale / pay error:', error);
      if (pendingSaleRef.current) {
        message.warning(
          `Чек ${pendingSaleRef.current.number} создан, но не оплачен. Нажмите «ПРОБИТЬ ЧЕК» ещё раз — дубль не появится.`
        );
      }
      showApiErrors(error, message, 'Не удалось провести чек — проверьте остатки на складе');
    } finally {
      submitInFlightRef.current = false;
    }
  }, [items, paymentType, customerName, createSale, paySale, activeShift, total, discount, discountError, totalMixedPaid, mixedAmounts, changeAmount, resetReceipt, hasInvalidPrice, printAndNotify]);

  // Горячие клавиши для кассира (F2 — Скан, F9 — Пробить, Esc — Сброс)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'F2') {
        e.preventDefault();
        focusBarcode();
      } else if (e.key === 'F9' || (e.ctrlKey && e.key === 'Enter')) {
        e.preventDefault();
        // Кнопка блокируется по isSubmitting || isPaying, а хоткей смотрел
        // только на isSubmitting: второе нажатие во время оплаты создавало
        // вторую продажу и списывало товар дважды.
        if (items.length && !isSubmitting && !isPaying && !submitInFlightRef.current) {
          handleSubmit();
        }
      } else if (e.key === 'Escape') {
        if (items.length > 0) {
          e.preventDefault();
          resetReceipt();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [items, isSubmitting, isPaying, total, paymentType, customerName, handleSubmit, resetReceipt]);

  if (isLoadingShift) {
    return (
      <div className={styles.loadingContainer}>
        <Spin size="large">
          <div style={{ padding: 24 }}>Загрузка кассовой смены...</div>
        </Spin>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>Касса (POS)</h1>
        <div className={styles.hotkeysHint}>
          <span><kbd>F9</kbd> Оплата</span>
          <span><kbd>Esc</kbd> Сброс</span>
        </div>
      </header>

      {activeShift && (
        <div className={styles.shiftPanelWrapper}>
          <ShiftControlPanel
            shift={activeShift}
            onDeposit={() => setIsCashOpOpen(true)}
            onWithdraw={() => setIsCashOpOpen(true)}
            onXReport={() => {
              setReportType('x');
              setIsShiftReportOpen(true);
            }}
            onCloseShift={() => {
              setReportType('z');
              setIsShiftReportOpen(true);
            }}
          />
        </div>
      )}

      <div className={styles.posGrid}>
        {/* Левая колонка: сканирование и чек в одной карточке */}
        <Card
          className={styles.receiptCard}
          title={`Текущий чек (${items.length} поз.)`}
          extra={
            <ReceiptPrintControls
              lastReceiptText={lastReceiptText}
              onReprint={() => printAndNotify(lastReceiptText)}
              onTest={() => printAndNotify(buildTestReceipt())}
            />
          }
        >
          <div className={styles.scanInputs}>
            <div className={styles.barcodeField}>
              <Input
                ref={barcodeRef}
                label="Штрих-код (сканер)"
                value={barcode}
                placeholder="Отсканируйте или введите штрих-код"
                autoComplete="off"
                onChange={(event) => setBarcode(event.target.value)}
                onPressEnter={handleScan}
                suffix={isLooking ? <Spin size="small" /> : <ScanLine size={16} />}
              />
            </div>

            <div className={styles.searchField}>
              <label className={styles.fieldLabel}>Поиск товара по названию</label>
              <Select
                showSearch
                placeholder="Введите название"
                value={null}
                onSearch={setProductSearch}
                onChange={(val, option) => {
                  if (option?.product) {
                    addToReceipt(option.product);
                    focusBarcode();
                  }
                }}
                filterOption={false}
                loading={isSearchingProducts}
                className={styles.productSelect}
                suffixIcon={<Search size={16} />}
                options={searchProducts.map((p) => ({
                  value: p.id,
                  label: `${p.name} — ${Number(p.selling_price || 0).toFixed(2)} KGS`,
                  product: p,
                }))}
              />
            </div>
          </div>

          <div className={styles.receiptItemsContainer}>
            {items.length === 0 ? (
              <Empty description="Чек пустой — отсканируйте товар или найдите по названию" />
            ) : (
              <ul className={styles.items}>
                {items.map((item) => (
                  <li key={item.product} className={styles.item}>
                    <div className={styles.itemInfo}>
                      <span className={styles.itemName}>{item.name}</span>
                      <span className={styles.itemPrice}>
                        {Number.isFinite(item.price)
                          ? `${formatMoney(item.price)} KGS`
                          : 'цена не указана'}
                      </span>
                    </div>

                    <div className={styles.quantityControls}>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => adjustQuantity(item.product, -1)}
                        className={styles.qtyBtn}
                      >
                        <Minus size={14} />
                      </Button>

                      <InputNumber
                        className={styles.itemQuantity}
                        min={0.01}
                        step={1}
                        value={item.quantity}
                        onChange={(value) => updateQuantity(item.product, value)}
                      />

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => adjustQuantity(item.product, 1)}
                        className={styles.qtyBtn}
                      >
                        <Plus size={14} />
                      </Button>
                    </div>

                    <span className={styles.itemTotal}>
                      {formatMoney(Number(item.price) * Number(item.quantity || 0))}
                    </span>

                    <Button
                      variant="ghost"
                      danger
                      icon={<Trash2 size={16} />}
                      onClick={() => removeItem(item.product)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        {/* Правая колонка: итого, сдача, выбор оплаты */}
        <div className={styles.rightColumn}>
          <Card className={styles.payCard}>
            <div className={styles.totalDisplay}>
              <span className={styles.totalLabel}>Итого к оплате</span>
              <strong className={styles.totalAmount}>{formatMoney(total)} KGS</strong>
              {discount > 0 && (
                <span className={styles.discountSummary}>
                  Сумма {formatMoney(subtotal)} · скидка −{formatMoney(discount)}
                </span>
              )}
            </div>

            <div className={styles.discountSection}>
              <Input
                label="Скидка, сом"
                value={discountInput}
                inputMode="decimal"
                placeholder="0"
                autoComplete="off"
                status={discountError ? 'error' : undefined}
                onChange={(event) => setDiscountInput(event.target.value.replace(/[^\d.,]/g, ''))}
                allowClear
              />
              {discountError && <span className={styles.discountError} role="alert">{discountError}</span>}
            </div>

            <div className={styles.paySection}>
              <label className={styles.fieldLabel}>Способ оплаты</label>
              <Segmented
                block
                value={paymentType}
                onChange={setPaymentType}
                options={[
                  { label: 'Наличные', value: 'cash', icon: <Banknote size={16} /> },
                  { label: 'MBank QR', value: 'qr_mbank', icon: <QrCode size={16} /> },
                  { label: 'Перевод', value: 'bank_transfer', icon: <DollarSign size={16} /> },
                  { label: 'Составная', value: 'mixed', icon: <Coins size={16} /> },
                ]}
              />
            </div>

            {/* QR на экране не показываем: на кассе лежит распечатанный QR,
                кассиру нужна только сумма к переводу. */}
            {paymentType === 'qr_mbank' && (
              <div className={styles.mbankSection}>
                <div className={styles.qrInstructions}>
                  {/* Сумма — с копейками: toFixed(0) округлял чек до целого сома. */}
                  Покупатель сканирует QR на кассе и переводит <strong>{formatMoney(total)} KGS</strong>.<br/>
                  После подтверждения перевода нажмите кнопку ниже.
                </div>
              </div>
            )}

            {paymentType === 'cash' && (
              <div className={styles.cashSection}>
                <label className={styles.fieldLabel}>Внесено наличными</label>
                <Input
                  type="number"
                  placeholder="Внесенная сумма"
                  value={receivedAmount}
                  onChange={(e) => setReceivedAmount(e.target.value)}
                />

                <div className={styles.cashBills}>
                  <button
                    type="button"
                    className={styles.billBtn}
                    onClick={() => setReceivedAmount(formatMoney(total))}
                  >
                    Без сдачи
                  </button>
                  {CASH_BILLS.map((bill) => (
                    <button
                      type="button"
                      key={bill}
                      className={styles.billBtn}
                      onClick={() => setReceivedAmount(String(bill))}
                    >
                      {bill}
                    </button>
                  ))}
                </div>

                {Boolean(receivedAmount) && (
                  <div className={`${styles.changeBox} ${isShortPayment ? styles.short : styles.exact}`}>
                    {isShortPayment ? (
                      <span>Не хватает: <strong>{formatMoney(total - Number(receivedAmount))} KGS</strong></span>
                    ) : (
                      <span>Сдача: <strong>{changeAmount.toFixed(2)} KGS</strong></span>
                    )}
                  </div>
                )}
              </div>
            )}

            {paymentType === 'mixed' && (
              <div className={styles.mixedSection}>
                <label className={styles.fieldLabel}>Распределение оплаты</label>
                <div className={styles.mixedGrid}>
                  <Input
                    label="Наличные"
                    type="number"
                    value={mixedAmounts.cash}
                    onChange={(e) => setMixedAmounts({ ...mixedAmounts, cash: e.target.value })}
                    placeholder="0.00"
                  />
                  {/*
                  <Input
                    label="Kaspi QR"
                    type="number"
                    value={mixedAmounts.qr_kaspi}
                    onChange={(e) => setMixedAmounts({ ...mixedAmounts, qr_kaspi: e.target.value })}
                    placeholder="0.00"
                  />
                  <Input
                    label="MBank QR"
                    type="number"
                    value={mixedAmounts.qr_mbank}
                    onChange={(e) => setMixedAmounts({ ...mixedAmounts, qr_mbank: e.target.value })}
                    placeholder="0.00"
                  />
                  <Input
                    label="Карта Visa/MC"
                    type="number"
                    value={mixedAmounts.card_visa}
                    onChange={(e) => setMixedAmounts({ ...mixedAmounts, card_visa: e.target.value })}
                    placeholder="0.00"
                  />
                  <Input
                    label="Элкарт"
                    type="number"
                    value={mixedAmounts.elcart}
                    onChange={(e) => setMixedAmounts({ ...mixedAmounts, elcart: e.target.value })}
                    placeholder="0.00"
                  />
                  */}
                  <Input
                    label="Перевод"
                    type="number"
                    value={mixedAmounts.bank_transfer}
                    onChange={(e) => setMixedAmounts({ ...mixedAmounts, bank_transfer: e.target.value })}
                    placeholder="0.00"
                  />
                </div>
                <div className={styles.mixedSummary}>
                  <div className={styles.mixedRow}>
                    <span>Оплачено:</span>
                    <strong>{totalMixedPaid.toFixed(2)} KGS</strong>
                  </div>
                  <div className={styles.mixedRow}>
                    <span>Осталось распределить:</span>
                    <strong className={remainingMixed > 0 ? styles.remainingDanger : styles.remainingSuccess}>
                      {remainingMixed.toFixed(2)} KGS
                    </strong>
                  </div>
                </div>
              </div>
            )}

            <div className={styles.customerRow}>
              <label className={styles.fieldLabel}>Покупатель (необязательно)</label>
              <Input
                value={customerName}
                placeholder="Имя розничного покупателя"
                onChange={(event) => setCustomerName(event.target.value)}
              />
            </div>

            <div className={styles.actions}>
              <Button variant="secondary" onClick={resetReceipt} disabled={isSubmitting || isPaying || !items.length}>
                Сброс (Esc)
              </Button>
              <Button
                variant="primary"
                loading={isSubmitting || isPaying}
                disabled={
                  !items.length ||
                  hasInvalidPrice ||
                  !Number.isFinite(total) ||
                  Boolean(discountError) ||
                  (paymentType === 'cash' && isShortPayment) ||
                  (paymentType === 'mixed' && Math.abs(totalMixedPaid - total) > 0.01) ||
                  isSubmitting ||
                  isPaying
                }
                onClick={handleSubmit}
                className={styles.submitBtn}
              >
                {paymentType === 'qr_mbank' ? '✅ Оплата получена' : 'ПРОБИТЬ ЧЕК (F9)'}
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {printer}

      {/* Оверлей открытия смены */}
      {!isLoadingShift && !activeShift && (
        <OpenShiftOverlay onOpenSuccess={refetchShift} />
      )}

      {/* Модалки управления сменой */}
      <CashOperationModal
        open={isCashOpOpen}
        onClose={() => setIsCashOpOpen(false)}
        shift={activeShift}
      />

      <ShiftReportModal
        open={isShiftReportOpen}
        onClose={() => setIsShiftReportOpen(false)}
        shift={activeShift}
        type={reportType}
        onCloseSuccess={() => {
          setIsShiftReportOpen(false);
          refetchShift();
        }}
      />
    </div>
  );
};

export default CashierDeskPage;
