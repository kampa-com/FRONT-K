import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { Select, message } from 'antd';
import { ArrowLeft, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui';
import { useCreatePaymentMutation, useGetCashboxesQuery } from '@/api/financeApi';
import { useGetProductsQuery } from '@/api/productApi';
import { useConfirmPurchaseMutation, useCreatePurchaseMutation } from '@/api/purchaseApi';
import { useGetSuppliersSelectQuery, useLazyGetSupplierByIdQuery } from '@/api/supplierApi';
import { useGetWarehousesQuery } from '@/api/warehouseApi';
import {
  getActiveProductPackages,
  getPackagePurchaseUnitPrice,
  getPurchaseItemBaseQuantity,
  PACKAGE_PURCHASE_MODE,
  UNIT_PURCHASE_MODE,
} from '@/utils/productPackages';
import { selectCurrentUser } from '@/store/slices/authSlice';
import { isAdminPurchaseRole } from './purchaseWorkflowPermissions';
import styles from '../sales/SaleCreatePage.module.scss';
import { today } from '@utils/date';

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
const mergeSelectOptions = (current, next) => {
  const map = new Map(current.map((item) => [String(item.value), item]));
  next.forEach((item) => {
    map.set(String(item.value), item);
  });
  return Array.from(map.values());
};
const getProductById = (products, productId) =>
  products.find((current) => String(current.id) === String(productId));
const getProductName = (product) =>
  product?.name || product?.product_name || product?.title || `Товар #${product?.id}`;
const buildProductOption = (product) => ({
  value: product.id,
  label: getProductName(product),
  searchText: `${getProductName(product)} ${product.sku || ''} ${product.barcode || ''}`.toLowerCase(),
});
const filterProductOption = (input, option) =>
  option?.searchText?.includes(input.trim().toLowerCase());

const SelectField = ({ label, ...props }) => (
  <div className={styles.inputGroup}>
    <label className={styles.label}>{label}</label>
    <Select {...props} />
  </div>
);

const PurchaseCreatePage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const currentUser = useSelector(selectCurrentUser);
  const [formData, setFormData] = useState({
    date: today(),
    supplier: undefined,
    warehouse: undefined,
    paymentAmount: '0.00',
    paymentCashbox: undefined,
    paymentMethod: 'cash',
    note: '',
    on_credit: false,
  });
  const [items, setItems] = useState([newPurchaseItem()]);
  const [supplierSearch, setSupplierSearch] = useState('');
  const [debouncedSupplierSearch, setDebouncedSupplierSearch] = useState('');
  const [supplierPage, setSupplierPage] = useState(1);
  const [supplierOptions, setSupplierOptions] = useState([]);
  const [productSearch, setProductSearch] = useState('');
  const [debouncedProductSearch, setDebouncedProductSearch] = useState('');
  const [productOptions, setProductOptions] = useState([]);
  const canAccessPurchaseCreate = isAdminPurchaseRole(currentUser?.role);

  const { data: suppliersData, isLoading: isLoadingSuppliers } = useGetSuppliersSelectQuery(
    {
      page: supplierPage,
      page_size: 20,
      ...(debouncedSupplierSearch ? { search: debouncedSupplierSearch } : {}),
    },
    {
      skip: !canAccessPurchaseCreate,
    }
  );
  const { data: cashboxesData, isLoading: isLoadingCashboxes } = useGetCashboxesQuery(
    { page_size: 200 },
    {
      skip: !canAccessPurchaseCreate,
    }
  );
  const { data: warehousesData, isLoading: isLoadingWarehouses } = useGetWarehousesQuery(
    { page_size: 200 },
    { skip: !canAccessPurchaseCreate }
  );
  const { data: productsData, isLoading: isLoadingProducts } = useGetProductsQuery(
    {
      page_size: 100,
      ...(debouncedProductSearch ? { search: debouncedProductSearch } : {}),
    },
    { skip: !canAccessPurchaseCreate }
  );
  const [getSupplierById] = useLazyGetSupplierByIdQuery();
  const [createPurchase, { isLoading: isCreating }] = useCreatePurchaseMutation();
  const [confirmPurchase, { isLoading: isConfirming }] = useConfirmPurchaseMutation();
  const [createPayment, { isLoading: isCreatingPayment }] = useCreatePaymentMutation();

  const cashboxes = toList(cashboxesData);
  const warehouses = toList(warehousesData);
  const products = productOptions;
  const selectedWarehouseName =
    warehouses.find((warehouse) => String(warehouse.id) === String(formData.warehouse))?.name ||
    '';
  const isSubmitting = isCreating || isConfirming || isCreatingPayment;
  const canConfirmPurchase = isAdminPurchaseRole(currentUser?.role);
  const hasMoreSuppliers = Boolean(suppliersData?.next);

  useEffect(() => {
    const timerId = setTimeout(() => {
      setDebouncedSupplierSearch(supplierSearch.trim());
    }, 300);

    return () => clearTimeout(timerId);
  }, [supplierSearch]);

  useEffect(() => {
    const timerId = setTimeout(() => {
      setDebouncedProductSearch(productSearch.trim());
    }, 300);

    return () => clearTimeout(timerId);
  }, [productSearch]);

  useEffect(() => {
    setProductOptions((prev) => {
      const map = new Map(prev.map((product) => [String(product.id), product]));
      toList(productsData).forEach((product) => map.set(String(product.id), product));
      return Array.from(map.values());
    });
  }, [productsData]);

  useEffect(() => {
    setSupplierPage(1);
    setSupplierOptions([]);
  }, [debouncedSupplierSearch]);

  useEffect(() => {
    const nextOptions = toList(suppliersData).map((supplier) => ({
      value: supplier.value ?? supplier.id,
      label: supplier.label || supplier.name || `#${supplier.id}`,
      name: supplier.name || supplier.label || `#${supplier.id}`,
      phone: supplier.phone || '',
      email: supplier.email || '',
      is_active: supplier.is_active,
    }));

    setSupplierOptions((prev) =>
      supplierPage === 1 ? mergeSelectOptions([], nextOptions) : mergeSelectOptions(prev, nextOptions)
    );
  }, [supplierPage, suppliersData]);

  useEffect(() => {
    if (!location.state?.prefillSupplierId) {
      return;
    }

    setFormData((prev) => ({
      ...prev,
      supplier: prev.supplier ?? location.state.prefillSupplierId,
      on_credit: true,
    }));

    getSupplierById(location.state.prefillSupplierId)
      .unwrap()
      .then((supplier) => {
        setSupplierOptions((prev) =>
          mergeSelectOptions(prev, [
            {
              value: supplier.id,
              label: supplier.name || supplier.legal_name || `#${supplier.id}`,
              name: supplier.name || supplier.legal_name || `#${supplier.id}`,
              phone: supplier.phone || '',
              email: supplier.email || '',
              is_active: supplier.is_active,
            },
          ])
        );
      })
      .catch(() => {});
  }, [getSupplierById, location.state]);

  if (!canAccessPurchaseCreate) {
    return (
      <div className={styles.container}>
        <Card>
          <div style={{ textAlign: 'center', padding: 'var(--space-state)', color: 'var(--text-muted)' }}>
            Создание закупки недоступно для вашей роли.
          </div>
        </Card>
      </div>
    );
  }

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleItemChange = (id, field, value) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, [field]: value } : item)));
  };

  const addItem = () => setItems((prev) => [...prev, newPurchaseItem()]);
  const handleSupplierPopupScroll = (event) => {
    const target = event.target;
    const reachedBottom =
      target.scrollTop + target.clientHeight >= target.scrollHeight - 16;

    if (reachedBottom && hasMoreSuppliers && !isLoadingSuppliers) {
      setSupplierPage((prev) => prev + 1);
    }
  };
  const removeItem = (id) => setItems((prev) => prev.filter((item) => item.id !== id));
  const calculateItemTotal = (item) => {
    const product = getProductById(products, item.product);
    return getPurchaseItemBaseQuantity(product, item) * Number(item.price || 0);
  };
  const calculateTotal = () => items.reduce((sum, item) => sum + calculateItemTotal(item), 0);

  const showApiErrors = (error, fallback = 'Ошибка при создании закупки') => {
    if (error.data) {
      Object.entries(error.data).forEach(([field, errors]) => {
        message.error(`${field}: ${Array.isArray(errors) ? errors[0] : errors}`);
      });
      return;
    }
    message.error(fallback);
  };

  const buildPayload = () => ({
    date: formData.date,
    supplier: formData.supplier,
    warehouse: formData.warehouse,
    payment_type: formData.paymentMethod,
    note: formData.note || '',
    on_credit: formData.on_credit,
    items: items.map((item) =>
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
    ),
  });

  const createInitialPayment = (purchase) => {
    const paymentAmount = Number(formData.paymentAmount || 0);
    if (paymentAmount <= 0) {
      return null;
    }

    return createPayment({
      date: formData.date,
      cashbox: formData.paymentCashbox,
      direction: 'out',
      method: formData.paymentMethod,
      amount: toMoney(paymentAmount),
      purchase: purchase.id,
      note: 'Оплата при создании закупки',
    }).unwrap();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const shouldConfirm = canConfirmPurchase && event.nativeEvent.submitter?.value === 'confirm';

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

    const total = calculateTotal();
    const paymentAmount = Number(formData.paymentAmount || 0);

    if (paymentAmount < 0) {
      message.error('Сумма оплаты не может быть отрицательной');
      return;
    }

    if (paymentAmount > total) {
      message.error('Сумма оплаты не может быть больше суммы закупки');
      return;
    }

    if (paymentAmount > 0 && !formData.paymentCashbox) {
      message.error('Выберите кассу для оплаты');
      return;
    }

    try {
      const purchase = await createPurchase(buildPayload()).unwrap();

      if (shouldConfirm) {
        await confirmPurchase(purchase.id).unwrap();
      }

      await createInitialPayment(purchase);

      if (shouldConfirm) {
        message.success('Закупка создана и подтверждена');
      } else {
        message.success('Закупка создана как черновик');
      }

      navigate('/purchases');
    } catch (error) {
      console.error('Create purchase error:', error);
      showApiErrors(error);
    }
  };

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
            <h2 className={styles.title}>
              {canConfirmPurchase ? 'Создание закупки' : 'Запрос на закупку'}
            </h2>
          </div>
        }
      >
        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Основная информация</h3>
            <div className={styles.grid}>
              <Input
                name="date"
                type="date"
                label="Дата"
                value={formData.date}
                onChange={(event) => handleChange('date', event.target.value)}
                disabled={isSubmitting}
                required
              />

              <SelectField
                label="Поставщик"
                value={formData.supplier}
                onChange={(value) => handleChange('supplier', value)}
                onSearch={setSupplierSearch}
                onPopupScroll={handleSupplierPopupScroll}
                showSearch
                filterOption={false}
                allowClear
                loading={isLoadingSuppliers}
                disabled={isSubmitting}
                options={supplierOptions}
              />

              <SelectField
                label="Склад"
                value={formData.warehouse}
                onChange={(value) => handleChange('warehouse', value)}
                loading={isLoadingWarehouses}
                disabled={isSubmitting}
                options={warehouses.map((warehouse) => ({
                  value: warehouse.id,
                  label: warehouse.name,
                }))}
              />
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Оплата при создании</h3>
            <div className={styles.paymentHint}>
              Если поставщику не платили сейчас, оставьте сумму 0.
            </div>
            <div className={styles.grid}>
              <Input
                type="number"
                min="0"
                step="0.01"
                label="Оплачено сейчас"
                value={formData.paymentAmount}
                onChange={(event) => handleChange('paymentAmount', event.target.value)}
                disabled={isSubmitting}
              />

              <SelectField
                label="Касса"
                value={formData.paymentCashbox}
                onChange={(value) => handleChange('paymentCashbox', value)}
                loading={isLoadingCashboxes}
                disabled={isSubmitting || Number(formData.paymentAmount || 0) <= 0}
                options={cashboxes.map((cashbox) => ({
                  value: cashbox.id,
                  label: cashbox.name,
                }))}
              />

              <SelectField
                label="Метод оплаты"
                value={formData.paymentMethod}
                onChange={(value) => handleChange('paymentMethod', value)}
                disabled={isSubmitting || Number(formData.paymentAmount || 0) <= 0}
                options={[
                  { value: 'cash', label: 'Наличные' },
                  { value: 'bank_transfer', label: 'Банковский перевод' },
                  { value: 'card', label: 'Карта' },
                  { value: 'other', label: 'Другое' },
                ]}
              />

              <div className={styles.debtPreview}>
                Долг поставщику:{' '}
                <strong>
                  {Math.max(calculateTotal() - Number(formData.paymentAmount || 0), 0).toLocaleString('ru-RU')} сом
                </strong>
              </div>
            </div>
          </div>

          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <h3 className={styles.sectionTitle}>Товары</h3>
              <Button htmlType="button" variant="outline" size="sm" onClick={addItem} disabled={isSubmitting}>
                <Plus size={16} />
                Добавить товар
              </Button>
            </div>
            <div className={styles.paymentHint}>
              {selectedWarehouseName
                ? `Выбран склад: ${selectedWarehouseName}`
                : 'Сначала выберите склад, чтобы было видно, куда пойдет приход товара.'}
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
                    const product = getProductById(products, item.product);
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
                            const nextProduct = getProductById(products, value);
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
                          disabled={isSubmitting}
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
                            disabled={isSubmitting || !product}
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
                              disabled={isSubmitting}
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
                            disabled={isSubmitting}
                          />
                          <div className={styles.itemQuantityHint}>
                            На склад
                            {selectedWarehouseName ? ` ${selectedWarehouseName}` : ''} поступит:{' '}
                            {baseQuantity.toLocaleString('ru-RU')} {unitLabel}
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
                          disabled={isSubmitting}
                        />
                      </td>
                      <td className={styles.itemTotal}>
                        {calculateItemTotal(item).toLocaleString('ru-RU')} сом
                      </td>
                      <td>
                        {items.length > 1 && (
                          <Button
                            htmlType="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeItem(item.id)}
                            disabled={isSubmitting}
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
              <Button htmlType="button" variant="outline" onClick={addItem} disabled={isSubmitting}>
                <Plus size={16} />
                Добавить товар еще
              </Button>
            </div>

            <div className={styles.totalSection}>
              <span className={styles.totalLabel}>Итого:</span>
              <span className={styles.totalValue}>{calculateTotal().toLocaleString('ru-RU')} сом</span>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Примечание</h3>
            <Input.TextArea
              name="note"
              label="Примечание"
              placeholder="Дополнительная информация"
              value={formData.note}
              onChange={(event) => handleChange('note', event.target.value)}
              className={styles.textarea}
              rows={3}
              disabled={isSubmitting}
            />
          </div>

          <div className={styles.actions}>
            <Button type="primary" htmlType="submit" loading={isSubmitting}>
              Сохранить черновик
            </Button>
            {canConfirmPurchase && (
              <Button type="primary" htmlType="submit" value="confirm" loading={isSubmitting}>
                Создать и подтвердить
              </Button>
            )}
            <Button htmlType="button" variant="outline" onClick={() => navigate('/purchases')} disabled={isSubmitting}>
              Отмена
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default PurchaseCreatePage;
