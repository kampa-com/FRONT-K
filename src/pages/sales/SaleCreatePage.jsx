import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { Select, message } from 'antd';
import { Button, Input, Card } from '@/components/ui';
import { ShoppingCart, ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { useGetCustomersSelectQuery, useLazyGetCustomerByIdQuery } from '@/api/customerApi';
import { useCreatePaymentMutation, useGetCashboxesQuery } from '@/api/financeApi';
import { useGetProductsQuery } from '@/api/productApi';
import { useCreateSaleMutation, useConfirmSaleMutation } from '@/api/saleApi';
import { useGetUsersQuery } from '@/api/userApi';
import { useGetWarehousesQuery } from '@/api/warehouseApi';
import {
  getActiveProductPackages,
  getPackageUnitPrice,
  getPackageUnitsCount,
  getSaleItemBaseQuantity,
  PACKAGE_SALE_MODE,
  UNIT_SALE_MODE,
} from '@/utils/productPackages';
import { getProductStock, isLowStock } from '@/utils/productStock';
import { PRICE_TYPE_LABELS, PRICE_TYPE_OPTIONS, getProductPrice } from '@/utils/pricing';
import { selectCurrentUser } from '@/store/slices/authSlice';
import { isAdminSaleRole, showApiErrors as showSaleApiErrors } from './saleWorkflow';
import styles from './SaleCreatePage.module.scss';

const createTempItemId = () => `tmp-sale-item-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const newSaleItem = () => ({
  id: createTempItemId(),
  product: undefined,
  mode: UNIT_SALE_MODE,
  quantity: '1.00',
  package: undefined,
  package_quantity: '1.00',
  packageUnitsCount: '',
  price: '0.00',
  manualPrice: false,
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

const syncItemPricing = (item, product, priceType) => {
  if (!product || item.manualPrice) {
    return item;
  }

  if (item.mode === PACKAGE_SALE_MODE && item.package) {
    return {
      ...item,
      packageUnitsCount: String(getPackageUnitsCount(product, item) || item.packageUnitsCount || ''),
      price: toMoney(getPackageUnitPrice(product, item, priceType)),
    };
  }

  return { ...item, price: toMoney(getProductPrice(product, priceType)) };
};

const SaleCreatePage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const currentUser = useSelector(selectCurrentUser);
  const isAgent = currentUser?.role === 'agent';
  const agentPriceType = currentUser?.agent_price_type || 'standard';
  const agentPriceTypeLabel =
    currentUser?.agent_price_type_display || PRICE_TYPE_LABELS[agentPriceType] || agentPriceType;
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    sale_type: 'wholesale',
    customer: undefined,
    retail_customer_name: '',
    retail_customer_phone: '',
    warehouse: undefined,
    paymentAmount: '0.00',
    paymentCashbox: undefined,
    paymentMethod: 'cash',
    note: '',
    on_credit: false,
    price_type: agentPriceType,
    delivery_responsible_type: 'agent',
    assigned_agent: undefined,
  });
  const [items, setItems] = useState([newSaleItem()]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [debouncedCustomerSearch, setDebouncedCustomerSearch] = useState('');
  const [customerPage, setCustomerPage] = useState(1);
  const [customerOptions, setCustomerOptions] = useState([]);
  const [selectedCustomerDetails, setSelectedCustomerDetails] = useState(null);
  const [productSearch, setProductSearch] = useState('');
  const [debouncedProductSearch, setDebouncedProductSearch] = useState('');
  const [productOptions, setProductOptions] = useState([]);

  const { data: customersData, isLoading: isLoadingCustomers } = useGetCustomersSelectQuery({
    page: customerPage,
    page_size: 20,
    ...(debouncedCustomerSearch ? { search: debouncedCustomerSearch } : {}),
  });
  const { data: cashboxesData, isLoading: isLoadingCashboxes } = useGetCashboxesQuery({ page_size: 200 });
  const { data: warehousesData, isLoading: isLoadingWarehouses } = useGetWarehousesQuery();
  const { data: productsData, isLoading: isLoadingProducts } = useGetProductsQuery({
    page_size: 100,
    ...(debouncedProductSearch ? { search: debouncedProductSearch } : {}),
    ...(formData.warehouse ? { warehouse: formData.warehouse } : {}),
  });
  // Справочник сотрудников доступен только руководству: кассиру и агенту
  // бэкенд отвечает 403, а список агентов им и не показывается.
  const canListUsers = isAdminSaleRole(currentUser?.role);
  const { data: usersData, isLoading: isLoadingUsers } = useGetUsersQuery(
    { page_size: 100 },
    { skip: !canListUsers }
  );
  const [getCustomerById] = useLazyGetCustomerByIdQuery();
  const [createSale, { isLoading: isCreating }] = useCreateSaleMutation();
  const [confirmSale, { isLoading: isConfirming }] = useConfirmSaleMutation();
  const [createPayment, { isLoading: isCreatingPayment }] = useCreatePaymentMutation();

  const cashboxes = toList(cashboxesData);
  const warehouses = toList(warehousesData);
  const products = productOptions;
  const selectedWarehouseName =
    warehouses.find((warehouse) => String(warehouse.id) === String(formData.warehouse))?.name ||
    '';
  const users = toList(usersData);
  const agents = users.filter((user) => user.role === 'agent' && user.is_active !== false);
  const isSubmitting = isCreating || isConfirming || isCreatingPayment;
  const isRetailSale = formData.sale_type === 'retail';
  const hasMoreCustomers = Boolean(customersData?.next);

  useEffect(() => {
    if (!isAgent || !currentUser?.id) {
      return;
    }

    setFormData((prev) => ({
      ...prev,
      sale_type: 'wholesale',
      delivery_responsible_type: 'agent',
      assigned_agent: currentUser.id,
      retail_customer_name: '',
      retail_customer_phone: '',
      price_type: agentPriceType,
    }));
  }, [agentPriceType, currentUser?.id, isAgent]);

  useEffect(() => {
    const timerId = setTimeout(() => {
      setDebouncedCustomerSearch(customerSearch.trim());
    }, 300);

    return () => clearTimeout(timerId);
  }, [customerSearch]);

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
    setCustomerPage(1);
    setCustomerOptions([]);
  }, [debouncedCustomerSearch]);

  useEffect(() => {
    const nextOptions = toList(customersData).map((customer) => ({
      value: customer.value ?? customer.id,
      label: customer.label || customer.name || `#${customer.id}`,
      name: customer.name || customer.label || `#${customer.id}`,
      phone: customer.phone || '',
      email: customer.email || '',
      is_active: customer.is_active,
    }));

    setCustomerOptions((prev) =>
      customerPage === 1 ? mergeSelectOptions([], nextOptions) : mergeSelectOptions(prev, nextOptions)
    );
  }, [customerPage, customersData]);

  useEffect(() => {
    if (isAgent) {
      return;
    }

    if (location.state?.saleType === 'retail') {
      setFormData((prev) => ({
        ...prev,
        sale_type: 'retail',
        customer: undefined,
        retail_customer_name: prev.retail_customer_name || '',
        retail_customer_phone: prev.retail_customer_phone || '',
        on_credit: false,
        delivery_responsible_type: 'pickup',
        assigned_agent: undefined,
      }));
    }
  }, [isAgent, location.state]);

  const handleChange = (field, value) => {
    if (field === 'sale_type') {
      if (isAgent) {
        setFormData((prev) => ({
          ...prev,
          sale_type: 'wholesale',
          delivery_responsible_type: 'agent',
          assigned_agent: currentUser?.id || prev.assigned_agent,
          retail_customer_name: '',
          retail_customer_phone: '',
        }));
        return;
      }

      if (value === 'retail') {
        setSelectedCustomerDetails(null);
      }

      setFormData((prev) => {
        if (value === 'retail') {
          return {
            ...prev,
            sale_type: value,
            customer: undefined,
            retail_customer_name: prev.retail_customer_name || '',
            retail_customer_phone: prev.retail_customer_phone || '',
            on_credit: false,
            delivery_responsible_type: 'pickup',
            assigned_agent: undefined,
          };
        }

        return {
          ...prev,
          sale_type: value,
          retail_customer_name: '',
          retail_customer_phone: '',
          delivery_responsible_type:
            prev.delivery_responsible_type === 'pickup' ? 'agent' : prev.delivery_responsible_type,
        };
      });
      return;
    }

    setFormData((prev) => ({ ...prev, [field]: value }));

    if (field === 'customer') {
      if (!value) {
        setSelectedCustomerDetails(null);
        setFormData((prev) => ({
          ...prev,
          customer: undefined,
          assigned_agent:
            prev.delivery_responsible_type === 'agent' ? undefined : prev.assigned_agent,
        }));
        return;
      }

      getCustomerById(value)
        .unwrap()
        .then((customer) => {
          setSelectedCustomerDetails(customer);
          setCustomerOptions((prev) =>
            mergeSelectOptions(prev, [
              {
                value: customer.id,
                label: customer.name || customer.legal_name || `#${customer.id}`,
                name: customer.name || customer.legal_name || `#${customer.id}`,
                phone: customer.phone || '',
                email: customer.email || '',
                is_active: customer.is_active,
              },
            ])
          );
          setFormData((prev) => ({
            ...prev,
            customer: value,
            assigned_agent:
              isAgent
                ? currentUser?.id || prev.assigned_agent
                : prev.delivery_responsible_type === 'agent'
                ? customer?.agent || prev.assigned_agent
                : prev.assigned_agent,
          }));
        })
        .catch(() => {
          setSelectedCustomerDetails(null);
          setFormData((prev) => ({
            ...prev,
            customer: value,
          }));
        });
      return;
    }

    if (field === 'delivery_responsible_type') {
      if (isAgent) {
        setFormData((prev) => ({
          ...prev,
          delivery_responsible_type: 'agent',
          assigned_agent: currentUser?.id || prev.assigned_agent,
        }));
        return;
      }

      if (isRetailSale) {
        setFormData((prev) => ({
          ...prev,
          delivery_responsible_type: 'pickup',
          assigned_agent: undefined,
        }));
        return;
      }

      setFormData((prev) => ({
        ...prev,
        delivery_responsible_type: value,
        assigned_agent:
          value === 'agent'
            ? prev.assigned_agent || selectedCustomerDetails?.agent
            : undefined,
      }));
    }

    if (field === 'price_type') {
      setItems((prev) =>
        prev.map((item) => {
          if (!item.product) {
            return item;
          }

          const product = getProductById(products, item.product);
          return syncItemPricing(item, product, value);
        })
      );
    }
  };

  const handleItemChange = (id, field, value) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const addItem = () => {
    setItems((prev) => [...prev, newSaleItem()]);
  };

  const handleCustomerPopupScroll = (event) => {
    const target = event.target;
    const reachedBottom =
      target.scrollTop + target.clientHeight >= target.scrollHeight - 16;

    if (reachedBottom && hasMoreCustomers && !isLoadingCustomers) {
      setCustomerPage((prev) => prev + 1);
    }
  };

  const removeItem = (id) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const calculateItemTotal = (item) => {
    const product = getProductById(products, item.product);
    return getSaleItemBaseQuantity(product, item) * Number(item.price || 0);
  };
  const calculateTotal = () => items.reduce((sum, item) => sum + calculateItemTotal(item), 0);

  const showApiErrors = (error, fallback = 'Ошибка при создании продажи') =>
    showSaleApiErrors(error, message, fallback);

  const buildPayload = () => ({
    date: formData.date,
    sale_type: formData.sale_type,
    ...(formData.customer && !isRetailSale ? { customer: formData.customer } : {}),
    ...(isRetailSale
      ? {
          ...(formData.retail_customer_name?.trim()
            ? { retail_customer_name: formData.retail_customer_name.trim() }
            : {}),
          ...(formData.retail_customer_phone?.trim()
            ? { retail_customer_phone: formData.retail_customer_phone.trim() }
            : {}),
        }
      : {}),
    ...(formData.warehouse && !isRetailSale ? { warehouse: formData.warehouse } : {}),
    ...(!isAgent ? { price_type: formData.price_type } : {}),
    delivery_responsible_type: isRetailSale ? 'pickup' : formData.delivery_responsible_type,
    ...(!isAgent && !isRetailSale && formData.delivery_responsible_type === 'agent' && formData.assigned_agent
      ? { assigned_agent: formData.assigned_agent }
      : {}),
    note: formData.note || '',
    on_credit: isRetailSale ? false : formData.on_credit,
    items: items.map((item) => ({
      product: item.product,
      ...(item.mode === PACKAGE_SALE_MODE && item.package
        ? {
            package: item.package,
            package_quantity: toMoney(item.package_quantity),
          }
        : {
            quantity: toMoney(item.quantity),
          }),
      ...(item.manualPrice ? { price: toMoney(item.price) } : {}),
    })),
  });

  const createInitialPayment = (sale) => {
    const paymentAmount = Number(formData.paymentAmount || 0);

    if (paymentAmount <= 0) {
      return null;
    }

    return createPayment({
      date: formData.date,
      cashbox: formData.paymentCashbox,
      direction: 'in',
      method: formData.paymentMethod,
      amount: toMoney(paymentAmount),
      sale: sale.id,
      note: 'Оплата при создании продажи',
    }).unwrap();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const shouldConfirm = !isAgent && event.nativeEvent.submitter?.value === 'confirm';

    if (!formData.date) {
      message.error('Укажите дату продажи');
      return;
    }

    if (!isRetailSale && (!formData.warehouse || !formData.customer)) {
      message.error('Заполните клиента и склад');
      return;
    }

    if (!isAgent && !isRetailSale && formData.delivery_responsible_type === 'agent' && !formData.assigned_agent) {
      message.error('Выберите агента или клиента с назначенным агентом');
      return;
    }

    const hasInvalidItem = items.some((item) => {
      const product = getProductById(products, item.product);
      const quantity =
        item.mode === PACKAGE_SALE_MODE
          ? Number(item.package_quantity || 0)
          : Number(item.quantity || 0);

      if (!item.product || quantity <= 0 || Number(item.price) < 0) {
        return true;
      }

      if (item.mode === PACKAGE_SALE_MODE) {
        return !item.package || getPackageUnitsCount(product, item) <= 0;
      }

      return false;
    });

    if (hasInvalidItem) {
      message.error('В каждом товаре выберите товар, количество и цену');
      return;
    }

    const total = calculateTotal();
    const paymentAmount = Number(formData.paymentAmount || 0);

    if (paymentAmount < 0) {
      message.error('Сумма оплаты не может быть отрицательной');
      return;
    }

    if (paymentAmount > total) {
      message.error('Сумма оплаты не может быть больше итога продажи');
      return;
    }

    if (paymentAmount > 0 && !formData.paymentCashbox) {
      message.error('Выберите кассу для оплаты');
      return;
    }

    try {
      const sale = await createSale(buildPayload()).unwrap();

      if (shouldConfirm) {
        await confirmSale(sale.id).unwrap();
      }

      await createInitialPayment(sale);

      const balance = total - paymentAmount;

      if (paymentAmount > 0 && balance > 0) {
        message.success(`Продажа создана. Оплачено ${toMoney(paymentAmount)}, долг ${toMoney(balance)}`);
      } else if (paymentAmount >= total && total > 0) {
        message.success('Продажа создана и полностью оплачена');
      } else if (isAgent) {
        message.success('Заявка сохранена как черновик и отправлена админу');
      } else if (shouldConfirm) {
        message.success('Продажа создана и подтверждена. Оплаты нет, сумма ушла в долг');
      } else {
        message.success('Продажа создана. Оплаты нет, сумма ушла в долг');
      }

      navigate('/sales');
    } catch (error) {
      console.error('Create sale error:', error);
      showApiErrors(error);
    }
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
        className={styles.saleCard}
        title={
          <div className={styles.titleSection}>
            <ShoppingCart className={styles.icon} />
            <h2 className={styles.title}>Создание продажи</h2>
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
                value={formData.date}
                onChange={(event) => handleChange('date', event.target.value)}
                disabled={isSubmitting}
                required
              />

              {!isAgent && (
                <Select
                  placeholder="Тип продажи"
                  value={formData.sale_type}
                  onChange={(value) => handleChange('sale_type', value)}
                  disabled={isSubmitting}
                  options={[
                    { value: 'wholesale', label: 'Оптовая' },
                    { value: 'retail', label: 'Розничная' },
                  ]}
                />
              )}

              <Select
                placeholder="Клиент"
                value={formData.customer}
                onChange={(value) => handleChange('customer', value)}
                onSearch={setCustomerSearch}
                onPopupScroll={handleCustomerPopupScroll}
                showSearch
                filterOption={false}
                allowClear
                loading={isLoadingCustomers}
                disabled={isSubmitting || isRetailSale}
                options={customerOptions}
              />

              {isRetailSale && (
                <>
                  <Input
                    placeholder="Имя покупателя (необязательно)"
                    value={formData.retail_customer_name}
                    onChange={(event) => handleChange('retail_customer_name', event.target.value)}
                    disabled={isSubmitting}
                  />
                  <Input
                    placeholder="Телефон покупателя (необязательно)"
                    value={formData.retail_customer_phone}
                    onChange={(event) => handleChange('retail_customer_phone', event.target.value)}
                    disabled={isSubmitting}
                  />
                </>
              )}

              {isAgent ? (
                <div className={styles.debtPreview}>
                  {'Тип цены: '}<strong>{agentPriceTypeLabel}</strong>
                </div>
              ) : (
                <Select
                  placeholder={'Тип цены'}
                  value={formData.price_type}
                  onChange={(value) => handleChange('price_type', value)}
                  disabled={isSubmitting}
                  options={PRICE_TYPE_OPTIONS}
                />
              )}

              <Select
                placeholder={isRetailSale ? "Склад (необязательно)" : "Склад"}
                value={formData.warehouse}
                onChange={(value) => handleChange('warehouse', value)}
                loading={isLoadingWarehouses}
                disabled={isSubmitting}
                allowClear
                options={warehouses.map((warehouse) => ({
                  value: warehouse.id,
                  label: warehouse.name,
                }))}
              />

              {!isAgent && (
                <Select
                  placeholder="Кто отвечает за доставку"
                  value={formData.delivery_responsible_type}
                  onChange={(value) => handleChange('delivery_responsible_type', value)}
                  disabled={isSubmitting || isRetailSale}
                  options={[
                    { value: 'agent', label: 'Агент' },
                    { value: 'pickup', label: 'Самовывоз' },
                  ]}
                />
              )}

              {!isRetailSale && formData.delivery_responsible_type === 'agent' && !isAgent && (
                <Select
                  placeholder="Агент"
                  value={formData.assigned_agent}
                  onChange={(value) => handleChange('assigned_agent', value)}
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
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Оплата при создании</h3>
            <div className={styles.paymentHint}>
              Если клиент не оплатил сейчас, оставьте сумму 0. Долг будет равен итогу продажи.
            </div>
            <div className={styles.grid}>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={formData.paymentAmount}
                onChange={(event) => handleChange('paymentAmount', event.target.value)}
                disabled={isSubmitting}
                placeholder="Оплачено сейчас"
              />

              <Select
                placeholder="Касса"
                value={formData.paymentCashbox}
                onChange={(value) => handleChange('paymentCashbox', value)}
                loading={isLoadingCashboxes}
                disabled={isSubmitting || Number(formData.paymentAmount || 0) <= 0}
                options={cashboxes.map((cashbox) => ({
                  value: cashbox.id,
                  label: cashbox.name,
                }))}
              />

              <Select
                placeholder="Метод оплаты"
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
                Долг клиента:{' '}
                <strong>
                  {Math.max(calculateTotal() - Number(formData.paymentAmount || 0), 0).toLocaleString('ru-RU')} KGS
                </strong>
              </div>

              <Select
                placeholder="Товар в долг"
                value={formData.on_credit}
                onChange={(value) => handleChange('on_credit', value)}
                disabled={isSubmitting}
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
              <Button htmlType="button" variant="outline" size="sm" onClick={addItem} disabled={isSubmitting}>
                <Plus size={16} />
                Добавить товар
              </Button>
            </div>
            <div className={styles.paymentHint}>
              {selectedWarehouseName
                ? `Выбран склад: ${selectedWarehouseName}`
                : 'Сначала выберите склад, чтобы видеть остаток и списание по нужному складу.'}
            </div>

            <div className={styles.itemsTable}>
              <table>
                <thead>
                  <tr>
                    <th>Товар</th>
                    <th style={{ width: '220px' }}>Режим продажи</th>
                    <th style={{ width: '170px' }}>Количество</th>
                    {!isAgent && <th style={{ width: '140px' }}>Цена</th>}
                    {!isAgent && <th style={{ width: '140px' }}>Сумма</th>}
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, index) => {
                    const product = getProductById(products, item.product);
                    const packages = getActiveProductPackages(product);
                    const baseQuantity = getSaleItemBaseQuantity(product, item);
                    const unitLabel = product?.unit_display || product?.unit || 'ед.';
                    const productStock = getProductStock(product);

                    return (
                      <tr key={item.id}>
                        <td data-label="Товар">
                          <div className={styles.itemRowHeader}>
                            <span className={styles.itemRowIndex}>Товар #{index + 1}</span>
                            {items.length > 1 && (
                              <Button
                                htmlType="button"
                                variant="ghost"
                                size="icon"
                                className={styles.removeItemButton}
                                onClick={() => removeItem(item.id)}
                                disabled={isSubmitting}
                              >
                                <Trash2 size={16} />
                              </Button>
                            )}
                          </div>
                          <Select
                            placeholder="Выберите товар"
                            value={item.product}
                            onChange={(value) => {
                              const nextProduct = getProductById(products, value);
                              const nextPackages = getActiveProductPackages(nextProduct);
                              const defaultPackage = nextPackages[0];
                              const nextItem = syncItemPricing(
                                {
                                  ...item,
                                  product: value,
                                  mode: defaultPackage ? PACKAGE_SALE_MODE : UNIT_SALE_MODE,
                                  quantity: '1.00',
                                  package: defaultPackage?.id,
                                  package_quantity: '1.00',
                                  packageUnitsCount: defaultPackage?.units_count || '',
                                  manualPrice: false,
                                },
                                nextProduct,
                                formData.price_type
                              );
                              setItems((prev) =>
                                prev.map((current) =>
                                  current.id === item.id ? nextItem : current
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
                          {product && (
                            <div className={styles.itemMetaStack}>
                              <div
                                className={`${styles.stockQuantity} ${isLowStock(productStock) ? styles.lowStockMeta : ''}`}
                              >
                                На складе
                                {selectedWarehouseName ? ` ${selectedWarehouseName}` : ''}:{' '}
                                {productStock === null
                                  ? '—'
                                  : `${productStock.toLocaleString('ru-RU')} ${unitLabel}`}
                              </div>
                            </div>
                          )}
                        </td>
                        <td data-label="Режим">
                          <div className={styles.itemCellStack}>
                            <Select
                              value={item.mode}
                              onChange={(value) => {
                                if (value === PACKAGE_SALE_MODE && packages.length === 0) {
                                  message.warning('У этого товара пока нет активных упаковок');
                                  return;
                                }

                                const nextItem = syncItemPricing(
                                  {
                                    ...item,
                                    mode: value,
                                    package:
                                      value === PACKAGE_SALE_MODE
                                        ? item.package || packages[0]?.id
                                        : undefined,
                                    package_quantity:
                                      value === PACKAGE_SALE_MODE ? item.package_quantity || '1.00' : '1.00',
                                    packageUnitsCount:
                                      value === PACKAGE_SALE_MODE
                                        ? item.packageUnitsCount || packages[0]?.units_count || ''
                                        : '',
                                    manualPrice: false,
                                  },
                                  product,
                                  formData.price_type
                                );
                                setItems((prev) =>
                                  prev.map((current) =>
                                    current.id === item.id ? nextItem : current
                                  )
                                );
                              }}
                              disabled={isSubmitting || !product}
                              options={[
                                {
                                  value: PACKAGE_SALE_MODE,
                                  label: 'Упаковкой',
                                  disabled: packages.length === 0,
                                },
                                { value: UNIT_SALE_MODE, label: 'Поштучно' },
                              ]}
                            />

                            {item.mode === PACKAGE_SALE_MODE && (
                              <Select
                                placeholder="Выберите упаковку"
                                value={item.package}
                                onChange={(value) => {
                                  const nextItem = syncItemPricing(
                                    {
                                      ...item,
                                      package: value,
                                      packageUnitsCount:
                                        packages.find((pkg) => String(pkg.id) === String(value))?.units_count || '',
                                      manualPrice: false,
                                    },
                                    product,
                                    formData.price_type
                                  );
                                  setItems((prev) =>
                                    prev.map((current) =>
                                      current.id === item.id ? nextItem : current
                                    )
                                  );
                                }}
                                disabled={isSubmitting || !product}
                                options={packages.map((pkg) => ({
                                  value: pkg.id,
                                  label: `${pkg.name} (${pkg.units_count} ${unitLabel})`,
                                }))}
                              />
                            )}
                          </div>
                        </td>
                        <td data-label="Количество">
                          <div className={styles.itemCellStack}>
                            <Input
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={item.mode === PACKAGE_SALE_MODE ? item.package_quantity : item.quantity}
                              onChange={(event) => {
                                const field =
                                  item.mode === PACKAGE_SALE_MODE ? 'package_quantity' : 'quantity';
                                handleItemChange(item.id, field, event.target.value);
                              }}
                              disabled={isSubmitting}
                            />
                            <div className={styles.itemQuantityHint}>
                              Со склада
                              {selectedWarehouseName ? ` ${selectedWarehouseName}` : ''} спишется:{' '}
                              {baseQuantity.toLocaleString('ru-RU')} {unitLabel}
                            </div>
                          </div>
                        </td>
                        <td data-label="Цена">
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.price}
                            onChange={(event) => {
                              handleItemChange(item.id, 'price', event.target.value);
                              handleItemChange(item.id, 'manualPrice', true);
                            }}
                            disabled={isSubmitting || isAgent}
                          />
                        </td>
                        <td data-label="Сумма" className={styles.itemTotal}>
                          {calculateItemTotal(item).toLocaleString('ru-RU')} KGS
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className={styles.sectionHeader}>
              <span />
              <Button htmlType="button" variant="outline" size="sm" onClick={addItem} disabled={isSubmitting}>
                <Plus size={16} />
                Добавить товар
              </Button>
            </div>
            <div className={styles.totalSection}>
              <span className={styles.totalLabel}>Итого:</span>
              <span className={styles.totalValue}>{calculateTotal().toLocaleString('ru-RU')} KGS</span>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Примечание</h3>
            <textarea
              name="note"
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
              {isAgent ? 'Отправить заявку админу' : 'Сохранить как черновик'}
            </Button>
            {!isAgent && (
              <Button type="primary" htmlType="submit" value="confirm" loading={isSubmitting}>
                Создать и списать товар
              </Button>
            )}
            <Button htmlType="button" variant="outline" onClick={() => navigate('/sales')} disabled={isSubmitting}>
              Отмена
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default SaleCreatePage;

