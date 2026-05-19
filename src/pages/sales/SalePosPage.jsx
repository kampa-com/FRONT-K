import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Input } from '@/components/ui';
import { useLazyGetProductByBarcodeQuery } from '@/api/productApi';
import { useCreateSaleMutation, useConfirmSaleMutation } from '@/api/saleApi';
import { useGetCustomersQuery } from '@/api/customerApi';
import { useGetUsersQuery } from '@/api/userApi';
import { useGetWarehousesQuery } from '@/api/warehouseApi';
import { PRICE_TYPE_OPTIONS, getProductPrice } from '@/utils/pricing';
import { ArrowLeft, Camera, CameraOff, ScanLine, ShoppingCart, Trash2 } from 'lucide-react';
import { Select, Spin, message } from 'antd';
import styles from './SalePosPage.module.scss';

const DEFAULT_PAYMENT_TYPE = 'cash';
const DECIMAL_STEPS = new Set(['kg', 'l', 'm', 'm2', 'm3']);

const toList = (data) => (Array.isArray(data) ? data : data?.results || []);
const formatMoney = (value) => Number(value || 0).toFixed(2);
const getDefaultQuantity = (product) => (product?.unit === 'pcs' ? '1' : '');
const getQuantityStep = (product) => (DECIMAL_STEPS.has(product?.unit) ? '0.001' : '1');
const getUnitLabel = (product) => product?.unit_display || product?.unit || '-';
const getLineTotal = (quantity, price) => formatMoney(Number(quantity || 0) * Number(price || 0));
const isLocalhostHost = (hostname) =>
  hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';

const getErrorMessage = (error, fallback) => {
  if (!error?.data) {
    return fallback;
  }

  if (typeof error.data === 'string') {
    return error.data;
  }

  if (error.data.detail) {
    return error.data.detail;
  }

  const firstEntry = Object.entries(error.data)[0];

  if (!firstEntry) {
    return fallback;
  }

  const [field, value] = firstEntry;
  return `${field}: ${Array.isArray(value) ? value[0] : value}`;
};

const SalePosPage = () => {
  const navigate = useNavigate();
  const barcodeInputRef = useRef(null);
  const quantityInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const detectorRef = useRef(null);
  const scanTimeoutRef = useRef(null);
  const processingRef = useRef(false);
  const lastScannedRef = useRef('');

  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    customer: undefined,
    warehouse: undefined,
    payment_type: DEFAULT_PAYMENT_TYPE,
    price_type: 'standard',
    delivery_responsible_type: 'agent',
    assigned_agent: undefined,
    assigned_driver: undefined,
  });
  const [barcodeInput, setBarcodeInput] = useState('');
  const [quantityInput, setQuantityInput] = useState('');
  const [foundProduct, setFoundProduct] = useState(null);
  const [cartItems, setCartItems] = useState([]);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [isStartingCamera, setIsStartingCamera] = useState(false);

  const { data: customersData, isLoading: isLoadingCustomers } = useGetCustomersQuery();
  const { data: warehousesData, isLoading: isLoadingWarehouses } = useGetWarehousesQuery();
  const { data: usersData, isLoading: isLoadingUsers } = useGetUsersQuery({ page_size: 100 });
  const [getProductByBarcode, { isFetching: isSearchingBarcode }] = useLazyGetProductByBarcodeQuery();
  const [createSale, { isLoading: isCreatingSale }] = useCreateSaleMutation();
  const [confirmSale, { isLoading: isConfirmingSale }] = useConfirmSaleMutation();

  const customers = toList(customersData);
  const warehouses = toList(warehousesData);
  const users = toList(usersData);
  const agents = users.filter((user) => user.role === 'agent' && user.is_active !== false);
  const drivers = users.filter((user) => user.role === 'driver' && user.is_active !== false);
  const isSubmitting = isCreatingSale || isConfirmingSale;
  const canRequestCamera =
    typeof window !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia &&
    (window.isSecureContext || isLocalhostHost(window.location.hostname));
  const barcodeDetectorSupported =
    typeof window !== 'undefined' && 'BarcodeDetector' in window;

  const totalAmount = useMemo(
    () => cartItems.reduce((sum, item) => sum + Number(item.lineTotal || 0), 0),
    [cartItems]
  );

  const stopCamera = () => {
    if (scanTimeoutRef.current) {
      window.clearTimeout(scanTimeoutRef.current);
      scanTimeoutRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    processingRef.current = false;
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  useEffect(() => {
    if (!barcodeDetectorSupported || detectorRef.current) {
      return;
    }

    try {
      detectorRef.current = new window.BarcodeDetector({
        formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf', 'codabar', 'qr_code'],
      });
    } catch (error) {
      detectorRef.current = new window.BarcodeDetector();
    }
  }, [barcodeDetectorSupported]);

  useEffect(() => {
    if (!cameraOpen || !videoRef.current) {
      return undefined;
    }

    let cancelled = false;

    const scanFrame = async () => {
      if (cancelled || !cameraOpen) {
        return;
      }

      const video = videoRef.current;

      if (!detectorRef.current) {
        scanTimeoutRef.current = window.setTimeout(scanFrame, 500);
        return;
      }

      if (!video || video.readyState < 2 || processingRef.current) {
        scanTimeoutRef.current = window.setTimeout(scanFrame, 250);
        return;
      }

      processingRef.current = true;

      try {
        const detectedCodes = await detectorRef.current.detect(video);
        const code = detectedCodes?.[0]?.rawValue?.trim();

        if (code && code !== lastScannedRef.current) {
          lastScannedRef.current = code;
          setBarcodeInput(code);
          stopCamera();
          await handleBarcodeLookup(code);
          window.setTimeout(() => {
            lastScannedRef.current = '';
          }, 1200);
          return;
        }
      } catch (error) {
        console.error('Barcode scan error:', error);
      } finally {
        processingRef.current = false;
      }

      scanTimeoutRef.current = window.setTimeout(scanFrame, 300);
    };

    scanFrame();

    return () => {
      cancelled = true;
      if (scanTimeoutRef.current) {
        window.clearTimeout(scanTimeoutRef.current);
        scanTimeoutRef.current = null;
      }
      processingRef.current = false;
    };
  }, [cameraOpen]);

  const focusBarcodeInput = () => {
    window.setTimeout(() => {
      barcodeInputRef.current?.focus();
    }, 0);
  };

  const focusQuantityInput = () => {
    window.setTimeout(() => {
      quantityInputRef.current?.focus();
      quantityInputRef.current?.select?.();
    }, 0);
  };

  const handleBarcodeLookup = async (code = barcodeInput) => {
    const cleanCode = code.trim();

    if (!cleanCode) {
      message.warning('Введите или отсканируйте штрихкод');
      return;
    }

    try {
      const product = await getProductByBarcode(cleanCode).unwrap();
      setFoundProduct(product);
      setQuantityInput(getDefaultQuantity(product));
      setCameraError('');
      focusQuantityInput();
    } catch (error) {
      setFoundProduct(null);
      setQuantityInput('');
      message.error(getErrorMessage(error, 'Товар не найден'));
      focusBarcodeInput();
    }
  };

  const handleStartCamera = async () => {
    if (!canRequestCamera) {
      setCameraError('Камера доступна только по HTTPS или на localhost');
      return;
    }

    try {
      setIsStartingCamera(true);
      setCameraError('');
      lastScannedRef.current = '';

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
        },
        audio: false,
      });

      streamRef.current = stream;
      setCameraOpen(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      if (!barcodeDetectorSupported) {
        setCameraError('Разрешение на камеру получено, но браузер не поддерживает распознавание штрихкодов');
      }
    } catch (error) {
      console.error('Camera access error:', error);
      setCameraError('Не удалось получить доступ к камере');
      stopCamera();
    } finally {
      setIsStartingCamera(false);
    }
  };

  const resetFoundProduct = () => {
    setFoundProduct(null);
    setBarcodeInput('');
    setQuantityInput('');
    focusBarcodeInput();
  };

  const handleAddToCart = () => {
    if (!foundProduct) {
      message.warning('Сначала найдите товар по штрихкоду');
      return;
    }

    if (!quantityInput || Number(quantityInput) <= 0) {
      message.warning('Введите корректное количество');
      focusQuantityInput();
      return;
    }

    const currentPrice = formatMoney(getProductPrice(foundProduct, formData.price_type));
    const nextLineTotal = getLineTotal(quantityInput, currentPrice);

    setCartItems((prev) => {
      const existingIndex = prev.findIndex((item) => item.barcode === foundProduct.barcode);

      if (existingIndex >= 0) {
        const nextItems = [...prev];
        const existingItem = nextItems[existingIndex];
        const mergedQuantity = String(
          Number(existingItem.quantity || 0) + Number(quantityInput || 0)
        );

        nextItems[existingIndex] = {
          ...existingItem,
          quantity: mergedQuantity,
          lineTotal: getLineTotal(mergedQuantity, existingItem.price),
        };

        return nextItems;
      }

      return [
        ...prev,
        {
          productId: foundProduct.id,
          name: foundProduct.name,
          barcode: foundProduct.barcode,
          unit: foundProduct.unit,
          unitDisplay: getUnitLabel(foundProduct),
          quantity: quantityInput,
          price: currentPrice,
          product: foundProduct,
          lineTotal: nextLineTotal,
        },
      ];
    });

    resetFoundProduct();
  };

  const handleRemoveCartItem = (barcode) => {
    setCartItems((prev) => prev.filter((item) => item.barcode !== barcode));
  };

  const handleCartQuantityChange = (barcode, nextQuantity) => {
    setCartItems((prev) =>
      prev.map((item) =>
        item.barcode === barcode
          ? {
              ...item,
              quantity: nextQuantity,
              lineTotal: getLineTotal(nextQuantity, item.price),
            }
          : item
      )
    );
  };

  const buildPayload = () => ({
    date: formData.date,
    ...(formData.customer ? { customer: formData.customer } : {}),
    warehouse: formData.warehouse,
    price_type: formData.price_type,
    delivery_responsible_type: formData.delivery_responsible_type,
    ...(formData.delivery_responsible_type === 'agent' && formData.assigned_agent
      ? { assigned_agent: formData.assigned_agent }
      : {}),
    ...(formData.delivery_responsible_type === 'driver' && formData.assigned_driver
      ? { assigned_driver: formData.assigned_driver }
      : {}),
    payment_type: formData.payment_type,
    items: cartItems.map((item) => ({
      product_barcode: item.barcode,
      quantity: item.quantity,
    })),
  });

  const submitSale = async ({ confirm }) => {
    if (!formData.date || !formData.warehouse) {
      message.error('Заполните дату и склад');
      return;
    }

    if (formData.delivery_responsible_type === 'agent' && !formData.assigned_agent) {
      message.error('Выберите агента или клиента с назначенным агентом');
      return;
    }

    if (formData.delivery_responsible_type === 'driver' && !formData.assigned_driver) {
      message.error('Выберите водителя');
      return;
    }

    if (!cartItems.length) {
      message.error('Добавьте хотя бы один товар в чек');
      return;
    }

    const hasInvalidQuantity = cartItems.some((item) => !item.quantity || Number(item.quantity) <= 0);

    if (hasInvalidQuantity) {
      message.error('В чеке есть позиции с некорректным количеством');
      return;
    }

    try {
      const sale = await createSale(buildPayload()).unwrap();

      if (confirm) {
        await confirmSale(sale.id).unwrap();
        message.success('Продажа создана и подтверждена');
      } else {
        message.success('Продажа сохранена');
      }

      navigate('/sales');
    } catch (error) {
      message.error(
        getErrorMessage(
          error,
          confirm ? 'Не удалось подтвердить продажу' : 'Не удалось сохранить продажу'
        )
      );
    }
  };

  const handleCustomerChange = (customerId) => {
    const customer = customers.find((current) => current.id === customerId);
    const nextPriceType = customer?.price_type || 'standard';
    setFormData((prev) => ({
      ...prev,
      customer: customerId,
      price_type: nextPriceType,
      assigned_agent: prev.delivery_responsible_type === 'agent' ? customer?.agent || prev.assigned_agent : prev.assigned_agent,
    }));
    setCartItems((prev) =>
      prev.map((item) => {
        const nextPrice = formatMoney(getProductPrice(item.product, nextPriceType));
        return {
          ...item,
          price: nextPrice,
          lineTotal: getLineTotal(item.quantity, nextPrice),
        };
      })
    );
  };

  const handlePriceTypeChange = (priceType) => {
    setFormData((prev) => ({ ...prev, price_type: priceType }));
    setCartItems((prev) =>
      prev.map((item) => {
        const nextPrice = formatMoney(getProductPrice(item.product, priceType));
        return {
          ...item,
          price: nextPrice,
          lineTotal: getLineTotal(item.quantity, nextPrice),
        };
      })
    );
  };

  const handleResponsibleTypeChange = (responsibleType) => {
    const customer = customers.find((current) => current.id === formData.customer);
    setFormData((prev) => ({
      ...prev,
      delivery_responsible_type: responsibleType,
      assigned_agent: responsibleType === 'agent' ? prev.assigned_agent || customer?.agent : undefined,
      assigned_driver: responsibleType === 'driver' ? prev.assigned_driver : undefined,
    }));
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Button variant="ghost" onClick={() => navigate('/sales')}>
          <ArrowLeft size={20} />
          Назад
        </Button>
      </div>

      <Card
        title={
          <div className={styles.titleSection}>
            <ShoppingCart className={styles.icon} />
            <h2 className={styles.title}>Касса по штрихкоду</h2>
          </div>
        }
      >
        <div className={styles.layout}>
          <div className={styles.leftColumn}>
            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>Параметры продажи</h3>
              <div className={styles.grid}>
                <Input
                  type="date"
                  value={formData.date}
                  onChange={(event) => setFormData((prev) => ({ ...prev, date: event.target.value }))}
                  disabled={isSubmitting}
                />

                <Select
                  placeholder="Клиент (необязательно)"
                  value={formData.customer}
                  onChange={handleCustomerChange}
                  loading={isLoadingCustomers}
                  disabled={isSubmitting}
                  allowClear
                  options={customers.map((customer) => ({
                    value: customer.id,
                    label: customer.name,
                  }))}
                />

                <Select
                  placeholder="Тип цены"
                  value={formData.price_type}
                  onChange={handlePriceTypeChange}
                  disabled={isSubmitting}
                  options={PRICE_TYPE_OPTIONS}
                />

                <Select
                  placeholder="Склад"
                  value={formData.warehouse}
                  onChange={(value) => setFormData((prev) => ({ ...prev, warehouse: value }))}
                  loading={isLoadingWarehouses}
                  disabled={isSubmitting}
                  options={warehouses.map((warehouse) => ({
                    value: warehouse.id,
                    label: warehouse.name,
                  }))}
                />

                <Select
                  placeholder="Ответственный за доставку"
                  value={formData.delivery_responsible_type}
                  onChange={handleResponsibleTypeChange}
                  disabled={isSubmitting}
                  options={[
                    { value: 'agent', label: 'Агент' },
                    { value: 'driver', label: 'Водитель' },
                    { value: 'pickup', label: 'Самовывоз' },
                  ]}
                />

                {formData.delivery_responsible_type === 'agent' && (
                  <Select
                    placeholder="Агент"
                    value={formData.assigned_agent}
                    onChange={(value) => setFormData((prev) => ({ ...prev, assigned_agent: value }))}
                    loading={isLoadingUsers}
                    disabled={isSubmitting}
                    options={agents.map((agent) => ({
                      value: agent.id,
                      label:
                        agent.full_name ||
                        `${agent.first_name || ''} ${agent.last_name || ''}`.trim() ||
                        agent.email,
                    }))}
                  />
                )}
                {formData.delivery_responsible_type === 'driver' && (
                  <Select
                    placeholder="Водитель"
                    value={formData.assigned_driver}
                    onChange={(value) => setFormData((prev) => ({ ...prev, assigned_driver: value }))}
                    loading={isLoadingUsers}
                    disabled={isSubmitting}
                    options={drivers.map((driver) => ({
                      value: driver.id,
                      label:
                        driver.full_name ||
                        `${driver.first_name || ''} ${driver.last_name || ''}`.trim() ||
                        driver.email,
                    }))}
                  />
                )}

                <Select
                  placeholder="Тип оплаты"
                  value={formData.payment_type}
                  onChange={(value) => setFormData((prev) => ({ ...prev, payment_type: value }))}
                  disabled={isSubmitting}
                  options={[
                    { value: 'cash', label: 'Наличные' },
                    { value: 'card', label: 'Карта' },
                    { value: 'bank_transfer', label: 'Банковский перевод' },
                    { value: 'other', label: 'Другое' },
                  ]}
                />
              </div>
            </div>

            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <h3 className={styles.sectionTitle}>Сканирование</h3>
                <div className={styles.cameraActions}>
                  {cameraOpen ? (
                    <Button htmlType="button" variant="outline" onClick={stopCamera}>
                      <CameraOff size={16} />
                      Остановить камеру
                    </Button>
                  ) : (
                    <Button
                      htmlType="button"
                      variant="outline"
                      onClick={handleStartCamera}
                      disabled={isStartingCamera || !canRequestCamera}
                    >
                      <Camera size={16} />
                      Включить камеру
                    </Button>
                  )}
                </div>
              </div>

              <form
                className={styles.scanForm}
                onSubmit={(event) => {
                  event.preventDefault();
                  handleBarcodeLookup();
                }}
              >
                <Input
                  ref={barcodeInputRef}
                  value={barcodeInput}
                  onChange={(event) => setBarcodeInput(event.target.value)}
                  placeholder="Сканируйте штрихкод"
                  disabled={isSubmitting || isSearchingBarcode}
                  suffix={isSearchingBarcode ? <Spin size="small" /> : <ScanLine size={18} />}
                />
                <Button htmlType="submit" disabled={isSubmitting || isSearchingBarcode}>
                  Найти товар
                </Button>
              </form>

              {cameraOpen && (
                <div className={styles.cameraPanel}>
                  <video ref={videoRef} className={styles.video} playsInline muted />
                  <div className={styles.cameraHint}>Наведите камеру на штрихкод товара</div>
                </div>
              )}

              {cameraError && <div className={styles.cameraError}>{cameraError}</div>}

              <div className={styles.productCard}>
                <h4 className={styles.productTitle}>Найденный товар</h4>

                {foundProduct ? (
                  <div className={styles.productDetails}>
                    <div className={styles.productGrid}>
                      <div>
                        <span className={styles.metaLabel}>Название</span>
                        <strong>{foundProduct.name}</strong>
                      </div>
                      <div>
                        <span className={styles.metaLabel}>Штрихкод</span>
                        <strong>{foundProduct.barcode || '-'}</strong>
                      </div>
                      <div>
                        <span className={styles.metaLabel}>Ед. изм.</span>
                        <strong>{getUnitLabel(foundProduct)}</strong>
                      </div>
                      <div>
                        <span className={styles.metaLabel}>Цена</span>
                        <strong>{formatMoney(getProductPrice(foundProduct, formData.price_type))} KGS</strong>
                      </div>
                      <div>
                        <span className={styles.metaLabel}>Остаток</span>
                        <strong>{foundProduct.total_stock || '0'}</strong>
                      </div>
                    </div>

                    <div className={styles.addRow}>
                      <Input
                        ref={quantityInputRef}
                        type="number"
                        min="0.001"
                        step={getQuantityStep(foundProduct)}
                        inputMode="decimal"
                        value={quantityInput}
                        onChange={(event) => setQuantityInput(event.target.value)}
                        placeholder={
                          foundProduct.unit === 'pcs' ? 'Количество' : 'Введите вес или объем'
                        }
                        disabled={isSubmitting}
                      />
                      <Button htmlType="button" onClick={handleAddToCart} disabled={isSubmitting}>
                        Добавить в чек
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className={styles.emptyState}>После сканирования здесь появится товар</div>
                )}
              </div>
            </div>
          </div>

          <div className={styles.rightColumn}>
            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <h3 className={styles.sectionTitle}>Чек</h3>
                <div className={styles.totalBadge}>{formatMoney(totalAmount)} KGS</div>
              </div>

              <div className={styles.itemsTable}>
                <table>
                  <thead>
                    <tr>
                      <th>Товар</th>
                      <th>Штрихкод</th>
                      <th>Ед.</th>
                      <th>Кол-во</th>
                      <th>Цена</th>
                      <th>Сумма</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {cartItems.length === 0 ? (
                      <tr>
                        <td colSpan="7" className={styles.emptyRow}>
                          Чек пока пуст
                        </td>
                      </tr>
                    ) : (
                      cartItems.map((item) => (
                        <tr key={item.barcode}>
                          <td>{item.name}</td>
                          <td className={styles.mono}>{item.barcode}</td>
                          <td>{item.unitDisplay}</td>
                          <td>
                            <Input
                              type="number"
                              min="0.001"
                              step={getQuantityStep({ unit: item.unit })}
                              inputMode="decimal"
                              value={item.quantity}
                              onChange={(event) =>
                                handleCartQuantityChange(item.barcode, event.target.value)
                              }
                              disabled={isSubmitting}
                            />
                          </td>
                          <td>{formatMoney(item.price)}</td>
                          <td className={styles.lineTotal}>{getLineTotal(item.quantity, item.price)}</td>
                          <td>
                            <Button
                              htmlType="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => handleRemoveCartItem(item.barcode)}
                              disabled={isSubmitting}
                            >
                              <Trash2 size={18} />
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className={styles.footer}>
                <div className={styles.summary}>
                  <span>Итого</span>
                  <strong>{formatMoney(totalAmount)} KGS</strong>
                </div>
                <div className={styles.actions}>
                  <Button
                    htmlType="button"
                    variant="outline"
                    onClick={() => submitSale({ confirm: false })}
                    disabled={isSubmitting}
                  >
                    Сохранить продажу
                  </Button>
                  <Button
                    htmlType="button"
                    onClick={() => submitSale({ confirm: true })}
                    loading={isSubmitting}
                  >
                    Подтвердить продажу
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default SalePosPage;
