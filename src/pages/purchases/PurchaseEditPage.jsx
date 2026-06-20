import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Modal, Select, Spin, message } from 'antd';
import { ArrowLeft, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui';
import { useGetProductsQuery, useLazyGetProductByIdQuery } from '@/api/productApi';
import {
  useGetPurchaseByIdQuery,
  useSetPurchaseStatusMutation,
  useUpdatePurchaseMutation,
} from '@/api/purchaseApi';
import { useGetSuppliersQuery } from '@/api/supplierApi';
import { useGetWarehousesQuery } from '@/api/warehouseApi';
import { selectCurrentUser } from '@/store/slices/authSlice';
import {
  getActiveProductPackages,
  getPackagePurchaseUnitPrice,
  getPurchaseItemBaseQuantity,
  PACKAGE_PURCHASE_MODE,
  UNIT_PURCHASE_MODE,
} from '@/utils/productPackages';
import {
  FINAL_PURCHASE_STATUSES,
  getPurchaseStatusLabel,
  PURCHASE_SET_STATUS_OPTIONS,
} from './purchaseWorkflow';
import { isAdminPurchaseRole } from './purchaseWorkflowPermissions';
import styles from '../sales/SaleCreatePage.module.scss';

const newPurchaseItem = () => ({
  id: Date.now() + Math.random(),
  product: undefined,
  mode: UNIT_PURCHASE_MODE,
  quantity: '1.00',
  package: undefined,
  package_quantity: '1.00',
  packageUnitsCount: '',
  price: '0.00',
});

const toMoney = (value) => Number(value || 0).toFixed(2);
const toList = (data) => (Array.isArray(data) ? data : data?.results || []);
const getEntityId = (value) => value?.id || value || undefined;
const getItemProductId = (item) => getEntityId(item.product);
const getProductName = (product) =>
  product?.name || product?.product_name || product?.title || `Товар #${product?.id}`;
const buildProductOption = (product) => ({
  value: String(product.id),
  label: getProductName(product),
  searchText: `${getProductName(product)} ${product.sku || ''} ${product.barcode || ''}`.toLowerCase(),
});
const filterProductOption = (input, option) =>
  option?.searchText?.includes(input.trim().toLowerCase());
const buildItemsSignature = (items) =>
  JSON.stringify(
    items.map((item) => ({
      product: String(item.product || ''),
      mode: item.mode,
      quantity: toMoney(item.quantity),
      package: String(item.package || ''),
      package_quantity: toMoney(item.package_quantity),
      price: toMoney(item.price),
    }))
  );
const valuesMatch = (left, right) => String(left ?? '') === String(right ?? '');

const SelectField = ({ label, ...props }) => (
  <div className={styles.inputGroup}>
    <label className={styles.label}>{label}</label>
    <Select {...props} />
  </div>
);

const PurchaseEditPage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const currentUser = useSelector(selectCurrentUser);
  const [formData, setFormData] = useState({
    date: '',
    supplier: undefined,
    warehouse: undefined,
    payment_type: 'cash',
    on_credit: false,
    note: '',
    warehouse_note: '',
  });
  const [items, setItems] = useState([newPurchaseItem()]);
  const initialPurchase = useRef(null);
  const missingProductRequests = useRef(new Set());
  const [productSearch, setProductSearch] = useState('');
  const [debouncedProductSearch, setDebouncedProductSearch] = useState('');
  const [productOptions, setProductOptions] = useState([]);

  const {
    data: purchaseData,
    isLoading: isLoadingPurchase,
    refetch: refetchPurchase,
  } = useGetPurchaseByIdQuery(id);
  const { data: suppliersData, isLoading: isLoadingSuppliers } = useGetSuppliersQuery();
  const { data: warehousesData, isLoading: isLoadingWarehouses } = useGetWarehousesQuery({
    page_size: 200,
  });
  const { data: productsData, isLoading: isLoadingProducts } = useGetProductsQuery({
    page_size: 200,
    ...(debouncedProductSearch ? { search: debouncedProductSearch } : {}),
  });
  const [fetchProductById] = useLazyGetProductByIdQuery();
  const [updatePurchase, { isLoading: isUpdating }] = useUpdatePurchaseMutation();
  const [setPurchaseStatus, { isLoading: isSettingStatus }] =
    useSetPurchaseStatusMutation();
  const [hydratedProducts, setHydratedProducts] = useState([]);

  const suppliers = toList(suppliersData);
  const warehouses = toList(warehousesData);
  const products = useMemo(() => {
    const productMap = new Map(
      productOptions.map((product) => [String(product.id), product])
    );

    hydratedProducts.forEach((product) => {
      productMap.set(String(product.id), product);
    });

    toList(purchaseData?.items).forEach((item) => {
      const productId = getItemProductId(item);

      if (!productId || productMap.has(String(productId))) {
        return;
      }

      productMap.set(String(productId), {
        ...(typeof item.product === 'object' ? item.product : {}),
        id: productId,
        name:
          item.product_name ||
          item.product?.name ||
          item.product_title ||
          `Товар #${productId}`,
        sku: item.sku || item.product?.sku,
        barcode: item.barcode || item.product?.barcode,
      });
    });

    return Array.from(productMap.values());
  }, [productOptions, purchaseData, hydratedProducts]);
  const isAdmin = isAdminPurchaseRole(currentUser?.role);
  const isFinalPurchaseStatus = FINAL_PURCHASE_STATUSES.includes(purchaseData?.status);
  const isReceived = purchaseData?.status === 'received';
  const isEditable = isAdmin && !isFinalPurchaseStatus;
  const isSubmitting = isUpdating || isSettingStatus;

  useEffect(() => {
    const timerId = setTimeout(() => {
      setDebouncedProductSearch(productSearch.trim());
    }, 300);

    return () => clearTimeout(timerId);
  }, [productSearch]);

  useEffect(() => {
    setProductOptions((prev) => {
      const productMap = new Map(prev.map((product) => [String(product.id), product]));
      toList(productsData).forEach((product) => productMap.set(String(product.id), product));
      return Array.from(productMap.values());
    });
  }, [productsData]);

  useEffect(() => {
    missingProductRequests.current.clear();
    setHydratedProducts([]);
    setProductOptions([]);
  }, [id]);

  useEffect(() => {
    if (!purchaseData) {
      return;
    }

    const nextFormData = {
      date: purchaseData.date || '',
      supplier: getEntityId(purchaseData.supplier),
      warehouse: getEntityId(purchaseData.warehouse),
      payment_type: purchaseData.payment_type || 'cash',
      on_credit: Boolean(purchaseData.on_credit),
      note: purchaseData.note || '',
      warehouse_note: purchaseData.warehouse_note || '',
    };

    const mappedItems = toList(purchaseData.items).map((item, index) => ({
      id: item.id || `${purchaseData.id}-${index}`,
      product: String(getItemProductId(item) ?? ''),
      mode: item.package_id || item.package ? PACKAGE_PURCHASE_MODE : UNIT_PURCHASE_MODE,
      quantity: String(item.quantity ?? '1.00'),
      package: item.package_id || getEntityId(item.package),
      package_quantity: String(item.package_quantity ?? '1.00'),
      packageUnitsCount: String(item.package_units_count ?? ''),
      price: toMoney(item.price ?? item.purchase_price ?? 0),
    }));
    const nextItems = mappedItems.length > 0 ? mappedItems : [newPurchaseItem()];

    setFormData(nextFormData);
    setItems(nextItems);
    initialPurchase.current = {
      formData: nextFormData,
      itemsSignature: buildItemsSignature(nextItems),
    };
  }, [purchaseData]);

  useEffect(() => {
    toList(purchaseData?.items).forEach((item) => {
      const productId = getItemProductId(item);

      if (!productId) {
        return;
      }

      const product = products.find((current) => String(current.id) === String(productId));
      const needsHydration =
        !product ||
        !Array.isArray(product.packages) ||
        product.purchase_price == null;

      if (!needsHydration || missingProductRequests.current.has(String(productId))) {
        return;
      }

      missingProductRequests.current.add(String(productId));
      fetchProductById(productId)
        .unwrap()
        .then((fullProduct) => {
          setHydratedProducts((prev) => {
            const nextMap = new Map(prev.map((current) => [String(current.id), current]));
            nextMap.set(String(fullProduct.id), fullProduct);
            return Array.from(nextMap.values());
          });
        })
        .catch(() => {});
    });
  }, [fetchProductById, products, purchaseData]);

  const calculateItemTotal = (item) => {
    const product = products.find((current) => String(current.id) === String(item.product));
    return getPurchaseItemBaseQuantity(product, item) * Number(item.price || 0);
  };
  const calculateTotal = () => items.reduce((sum, item) => sum + calculateItemTotal(item), 0);

  const showApiErrors = (error, fallback = 'Ошибка при обновлении закупки') => {
    if (error?.data) {
      Object.entries(error.data).forEach(([field, errors]) => {
        message.error(`${field}: ${Array.isArray(errors) ? errors[0] : errors}`);
      });
      return;
    }

    message.error(fallback);
  };

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleStatusChange = async (status) => {
    if (!status || status === purchaseData?.status) {
      return;
    }

    try {
      await setPurchaseStatus({ id, status }).unwrap();
      await refetchPurchase();
      message.success('Статус закупки изменен');
    } catch (error) {
      console.error('Set purchase status error:', error);
      showApiErrors(error, 'Не удалось изменить статус закупки');
    }
  };

  const handleItemChange = (itemId, field, value) => {
    setItems((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, [field]: value } : item))
    );
  };

  const addItem = () => setItems((prev) => [...prev, newPurchaseItem()]);
  const removeItem = (itemId) => setItems((prev) => prev.filter((item) => item.id !== itemId));

  const hasInventoryChanges = () => {
    const initial = initialPurchase.current;
    return (
      !valuesMatch(formData.warehouse, initial?.formData.warehouse) ||
      buildItemsSignature(items) !== initial?.itemsSignature
    );
  };

  const buildPayload = () => {
    const initial = initialPurchase.current?.formData || {};
    const payload = {};

    ['date', 'supplier', 'payment_type', 'on_credit', 'note', 'warehouse_note'].forEach((field) => {
      if (!valuesMatch(formData[field], initial[field])) {
        payload[field] = formData[field];
      }
    });

    if (!valuesMatch(formData.warehouse, initial.warehouse)) {
      payload.warehouse = formData.warehouse;
    }

    if (buildItemsSignature(items) !== initialPurchase.current?.itemsSignature) {
      payload.items = items.map((item) =>
        item.mode === PACKAGE_PURCHASE_MODE
          ? {
              product: item.product,
              package: item.package,
              package_quantity: toMoney(item.package_quantity),
              price: toMoney(item.price),
            }
          : {
              product: item.product,
              quantity: toMoney(item.quantity),
              price: toMoney(item.price),
            }
      );
    }

    return payload;
  };

  const confirmReceivingReset = () =>
    new Promise((resolve) => {
      Modal.confirm({
        title: 'Изменить принятую закупку?',
        content:
          'После изменения товаров или склада закупка будет снята с приёмки. Её потребуется принять на склад заново.',
        okText: 'Сохранить изменения',
        cancelText: 'Отмена',
        onOk: () => resolve(true),
        onCancel: () => resolve(false),
      });
    });

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!isEditable) {
      message.warning('Эту закупку нельзя редактировать в текущем статусе');
      return;
    }

    if (!formData.date || !formData.supplier || !formData.warehouse) {
      message.error('Заполните дату, поставщика и склад');
      return;
    }

    const hasInvalidItem = items.some(
      (item) =>
        !item.product ||
        Number(item.price) < 0 ||
        (item.mode === PACKAGE_PURCHASE_MODE
          ? !item.package || Number(item.package_quantity) <= 0
          : Number(item.quantity) <= 0)
    );

    if (hasInvalidItem) {
      message.error('Проверьте товары, количество и цену');
      return;
    }

    try {
      const inventoryChanged = hasInventoryChanges();

      if (isReceived && inventoryChanged && !(await confirmReceivingReset())) {
        return;
      }

      const payload = buildPayload();
      if (Object.keys(payload).length === 0) {
        message.info('Изменений нет');
        return;
      }

      const updatedPurchase = await updatePurchase({ id, ...payload }).unwrap();
      message.success('Закупка обновлена');
      navigate('/purchases', {
        state:
          inventoryChanged && ['arrived', 'confirmed'].includes(updatedPurchase?.status)
            ? {
                purchaseReceptionReset: true,
                purchaseNumber: updatedPurchase.number || purchaseData?.number,
              }
            : undefined,
      });
    } catch (error) {
      console.error('Update purchase error:', error);
      showApiErrors(error);
    }
  };

  if (isLoadingPurchase) {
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
        <Button variant="ghost" onClick={() => navigate('/purchases')}>
          <ArrowLeft size={20} />
          Назад
        </Button>
      </div>

      <Card
        title={
          <div className={styles.titleSection}>
            <ShoppingBag className={styles.icon} />
            <h2 className={styles.title}>Редактирование закупки {purchaseData?.number || ''}</h2>
          </div>
        }
      >
        <form onSubmit={handleSubmit} className={styles.form}>
          {isAdmin && (
            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>Управление статусом</h3>
              <div className={styles.grid}>
                <SelectField
                  label={`Текущий статус: ${getPurchaseStatusLabel(purchaseData?.status)}`}
                  value={purchaseData?.status}
                  onChange={handleStatusChange}
                  disabled={isFinalPurchaseStatus || isSubmitting}
                  options={
                    isFinalPurchaseStatus
                      ? [
                          {
                            value: purchaseData?.status,
                            label: getPurchaseStatusLabel(purchaseData?.status),
                          },
                        ]
                      : PURCHASE_SET_STATUS_OPTIONS
                  }
                />
              </div>
            </div>
          )}

          {isReceived && (
            <div className={styles.paymentHint}>
              Закупка уже принята на склад. Изменение товаров или склада отменит приёмку, и
              закупку потребуется принять заново. Изменение комментария или типа оплаты склад
              не затрагивает.
            </div>
          )}

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Основная информация</h3>
            <div className={styles.grid}>
              <Input
                type="date"
                label="Дата"
                value={formData.date}
                onChange={(event) => handleChange('date', event.target.value)}
                disabled={!isEditable || isSubmitting}
              />

              <SelectField
                label="Поставщик"
                value={formData.supplier}
                onChange={(value) => handleChange('supplier', value)}
                loading={isLoadingSuppliers}
                disabled={!isEditable || isSubmitting}
                options={suppliers.map((supplier) => ({
                  value: supplier.id,
                  label: supplier.name,
                }))}
              />

              <SelectField
                label="Склад"
                value={formData.warehouse}
                onChange={(value) => handleChange('warehouse', value)}
                loading={isLoadingWarehouses}
                disabled={!isEditable || isSubmitting}
                options={warehouses.map((warehouse) => ({
                  value: warehouse.id,
                  label: warehouse.name,
                }))}
              />

              <SelectField
                label="Тип оплаты"
                value={formData.payment_type}
                onChange={(value) => handleChange('payment_type', value)}
                disabled={!isEditable || isSubmitting}
                options={[
                  { value: 'cash', label: 'Наличные' },
                  { value: 'bank_transfer', label: 'Банковский перевод' },
                  { value: 'card', label: 'Карта' },
                  { value: 'other', label: 'Другое' },
                ]}
              />

              <SelectField
                label="Закупка в долг"
                value={formData.on_credit}
                onChange={(value) => handleChange('on_credit', value)}
                disabled={!isEditable || isSubmitting}
                options={[
                  { value: false, label: 'Нет' },
                  { value: true, label: 'Да' },
                ]}
              />
            </div>
          </div>

          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <h3 className={styles.sectionTitle}>Товары</h3>
              <Button htmlType="button" variant="outline" size="sm" onClick={addItem} disabled={!isEditable || isSubmitting}>
                <Plus size={16} />
                Добавить товар
              </Button>
            </div>

            <div className={styles.itemsTable}>
              <table>
                <thead>
                  <tr>
                    <th>Товар</th>
                    <th style={{ width: '220px' }}>Режим закупки</th>
                    <th style={{ width: '170px' }}>Количество</th>
                    <th style={{ width: '140px' }}>Цена</th>
                    <th style={{ width: '140px' }}>Сумма</th>
                    <th style={{ width: '50px' }} />
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, index) => {
                    const product = products.find(
                      (current) => String(current.id) === String(item.product)
                    );
                    const packages = getActiveProductPackages(product);
                    const baseQuantity = getPurchaseItemBaseQuantity(product, item);
                    const unitLabel = product?.unit_display || product?.unit || 'ед.';

                    return (
                    <tr key={item.id}>
                      <td>
                        <div className={styles.itemRowHeader}>
                          <span className={styles.itemRowIndex}>Товар #{index + 1}</span>
                        </div>
                        <Select
                          placeholder="Выберите товар"
                          value={item.product}
                          onChange={(value) => {
                            const nextProduct = products.find(
                              (current) => String(current.id) === String(value)
                            );
                            const nextPackages = getActiveProductPackages(nextProduct);
                            const defaultPackage = nextPackages[0];
                            setItems((prev) =>
                              prev.map((current) =>
                                current.id === item.id
                                  ? {
                                      ...current,
                                      product: value,
                                      mode: defaultPackage
                                        ? PACKAGE_PURCHASE_MODE
                                        : UNIT_PURCHASE_MODE,
                                      quantity: '1.00',
                                      package: defaultPackage?.id,
                                      package_quantity: '1.00',
                                      packageUnitsCount: defaultPackage?.units_count || '',
                                      price: defaultPackage
                                        ? toMoney(
                                            getPackagePurchaseUnitPrice(nextProduct, {
                                              ...current,
                                              package: defaultPackage.id,
                                            })
                                          )
                                        : toMoney(nextProduct?.purchase_price),
                                    }
                                  : current
                              )
                            );
                          }}
                          loading={isLoadingProducts}
                          disabled={!isEditable || isSubmitting}
                          style={{ width: '100%' }}
                          showSearch
                          onSearch={setProductSearch}
                          optionFilterProp="label"
                          filterOption={filterProductOption}
                          options={products.map(buildProductOption)}
                        />
                      </td>
                      <td>
                        <div className={styles.itemCellStack}>
                          <Select
                            value={item.mode}
                            onChange={(value) => {
                              if (value === PACKAGE_PURCHASE_MODE && packages.length === 0) {
                                message.warning('У этого товара нет активных упаковок');
                                return;
                              }

                              const selectedPackage =
                                packages.find((pkg) => String(pkg.id) === String(item.package)) ||
                                packages[0];
                              setItems((prev) =>
                                prev.map((current) =>
                                  current.id === item.id
                                    ? {
                                        ...current,
                                        mode: value,
                                        package:
                                          value === PACKAGE_PURCHASE_MODE
                                            ? selectedPackage?.id
                                            : undefined,
                                        package_quantity:
                                          value === PACKAGE_PURCHASE_MODE
                                            ? current.package_quantity || '1.00'
                                            : '1.00',
                                        packageUnitsCount:
                                          value === PACKAGE_PURCHASE_MODE
                                            ? selectedPackage?.units_count || ''
                                            : '',
                                        price:
                                          value === PACKAGE_PURCHASE_MODE
                                            ? toMoney(
                                                getPackagePurchaseUnitPrice(product, {
                                                  ...current,
                                                  package: selectedPackage?.id,
                                                })
                                              )
                                            : toMoney(product?.purchase_price),
                                      }
                                    : current
                                )
                              );
                            }}
                            disabled={!isEditable || isSubmitting || !product}
                            options={[
                              { value: UNIT_PURCHASE_MODE, label: 'Поштучно' },
                              {
                                value: PACKAGE_PURCHASE_MODE,
                                label: 'Упаковкой',
                                disabled: packages.length === 0,
                              },
                            ]}
                          />
                          {item.mode === PACKAGE_PURCHASE_MODE && (
                            <Select
                              placeholder="Выберите упаковку"
                              value={item.package}
                              onChange={(value) => {
                                const selectedPackage = packages.find(
                                  (pkg) => String(pkg.id) === String(value)
                                );
                                setItems((prev) =>
                                  prev.map((current) =>
                                    current.id === item.id
                                      ? {
                                          ...current,
                                          package: value,
                                          packageUnitsCount: selectedPackage?.units_count || '',
                                          price: toMoney(
                                            getPackagePurchaseUnitPrice(product, {
                                              ...current,
                                              package: value,
                                            })
                                          ),
                                        }
                                      : current
                                  )
                                );
                              }}
                              disabled={!isEditable || isSubmitting}
                              options={packages.map((pkg) => ({
                                value: pkg.id,
                                label: `${pkg.name} (${pkg.units_count} ${unitLabel})`,
                              }))}
                            />
                          )}
                        </div>
                      </td>
                      <td>
                        <div className={styles.itemCellStack}>
                          <Input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={
                              item.mode === PACKAGE_PURCHASE_MODE
                                ? item.package_quantity
                                : item.quantity
                            }
                            onChange={(event) =>
                              handleItemChange(
                                item.id,
                                item.mode === PACKAGE_PURCHASE_MODE
                                  ? 'package_quantity'
                                  : 'quantity',
                                event.target.value
                              )
                            }
                            disabled={!isEditable || isSubmitting}
                          />
                          <div className={styles.itemQuantityHint}>
                            На склад поступит: {baseQuantity.toLocaleString('ru-RU')} {unitLabel}
                          </div>
                        </div>
                      </td>
                      <td>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.price}
                          onChange={(event) => handleItemChange(item.id, 'price', event.target.value)}
                          disabled={!isEditable || isSubmitting}
                        />
                      </td>
                      <td className={styles.itemTotal}>
                        {calculateItemTotal(item).toLocaleString('ru-RU')} KGS
                      </td>
                      <td>
                        {items.length > 1 && (
                          <Button
                            htmlType="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeItem(item.id)}
                            disabled={!isEditable || isSubmitting}
                          >
                            <Trash2 size={18} />
                          </Button>
                        )}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className={styles.addMoreButton}>
              <Button htmlType="button" variant="outline" onClick={addItem} disabled={!isEditable || isSubmitting}>
                <Plus size={16} />
                Добавить товар еще
              </Button>
            </div>

            <div className={styles.totalSection}>
              <span className={styles.totalLabel}>Итого:</span>
              <span className={styles.totalValue}>{calculateTotal().toLocaleString('ru-RU')} KGS</span>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Примечание</h3>
            <Input.TextArea
              label="Комментарий менеджера"
              placeholder="Комментарий менеджера"
              value={formData.note}
              onChange={(event) => handleChange('note', event.target.value)}
              className={styles.textarea}
              rows={3}
              disabled={!isEditable || isSubmitting}
            />
            <Input.TextArea
              label="Комментарий для склада"
              placeholder="Комментарий для склада"
              value={formData.warehouse_note}
              onChange={(event) => handleChange('warehouse_note', event.target.value)}
              className={styles.textarea}
              rows={3}
              disabled={!isEditable || isSubmitting}
            />
          </div>

          <div className={styles.actions}>
            <Button htmlType="submit" loading={isSubmitting} disabled={!isEditable}>
              Сохранить изменения
            </Button>
            <Button htmlType="button" variant="outline" onClick={() => navigate('/purchases')} disabled={isSubmitting}>
              Отмена
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default PurchaseEditPage;
