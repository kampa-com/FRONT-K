import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Form, Modal, Popconfirm, Select, Spin, message } from 'antd';
import { Button, Input, Card } from '@/components/ui';
import { ShoppingCart, ArrowLeft, Plus, Trash2, WalletCards } from 'lucide-react';
import { useGetCustomersQuery } from '@/api/customerApi';
import {
  useCreateSaleExpenseMutation,
  useDeleteSaleExpenseMutation,
  useGetCashboxesQuery,
  useGetSaleExpensesBySaleQuery,
} from '@/api/financeApi';
import { useGetProductsQuery } from '@/api/productApi';
import { useGetSaleByIdQuery, useUpdateSaleMutation } from '@/api/saleApi';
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
import { PRICE_TYPE_OPTIONS, getProductPrice } from '@/utils/pricing';
import styles from './SaleCreatePage.module.scss';

const newSaleItem = () => ({
  id: Date.now() + Math.random(),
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
const getEntityId = (value) => value?.id || value || undefined;
const getItemProductId = (item) => getEntityId(item.product);
const today = () => new Date().toISOString().split('T')[0];
const formatAmount = (value) => `${Number(value || 0).toLocaleString('ru-RU')} KGS`;
const getProductById = (products, productId) =>
  products.find((current) => String(current.id) === String(productId));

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

const expenseCategoryOptions = [
  { value: 'delivery', label: 'Доставка' },
  { value: 'packaging', label: 'Упаковка' },
  { value: 'commission', label: 'Комиссия' },
  { value: 'salary', label: 'Зарплата' },
  { value: 'other', label: 'Другое' },
];

const paymentMethodOptions = [
  { value: 'cash', label: 'Наличные' },
  { value: 'bank_transfer', label: 'Банковский перевод' },
  { value: 'card', label: 'Карта' },
  { value: 'other', label: 'Другое' },
];

const SaleEditPage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [formData, setFormData] = useState({
    date: '',
    customer: undefined,
    warehouse: undefined,
    payment_type: 'cash',
    on_credit: false,
    price_type: 'standard',
    delivery_responsible_type: 'agent',
    assigned_agent: undefined,
    note: '',
  });
  const [items, setItems] = useState([newSaleItem()]);

  const { data: saleData, isLoading: isLoadingSale } = useGetSaleByIdQuery(id);
  const { data: expensesData, isLoading: isLoadingExpenses } = useGetSaleExpensesBySaleQuery(id);
  const { data: cashboxesData, isLoading: isLoadingCashboxes } = useGetCashboxesQuery();
  const { data: customersData, isLoading: isLoadingCustomers } = useGetCustomersQuery();
  const { data: warehousesData, isLoading: isLoadingWarehouses } = useGetWarehousesQuery();
  const { data: productsData, isLoading: isLoadingProducts } = useGetProductsQuery({ page_size: 100 });
  const { data: usersData, isLoading: isLoadingUsers } = useGetUsersQuery({ page_size: 100 });
  const [updateSale, { isLoading: isUpdating }] = useUpdateSaleMutation();
  const [createSaleExpense, { isLoading: isCreatingExpense }] = useCreateSaleExpenseMutation();
  const [deleteSaleExpense, { isLoading: isDeletingExpense }] = useDeleteSaleExpenseMutation();
  const [expenseForm] = Form.useForm();
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);

  const customers = toList(customersData);
  const warehouses = toList(warehousesData);
  const products = toList(productsData);
  const users = toList(usersData);
  const agents = users.filter((user) => user.role === 'agent' && user.is_active !== false);
  const expenses = toList(expensesData);
  const cashboxes = toList(cashboxesData);
  const isDraft = saleData?.status === 'draft';
  const isSubmitting = isUpdating;

  useEffect(() => {
    if (!saleData) {
      return;
    }

    setFormData({
      date: saleData.date || '',
      customer: getEntityId(saleData.customer),
      warehouse: getEntityId(saleData.warehouse),
      payment_type: saleData.payment_type || 'cash',
      on_credit: Boolean(saleData.on_credit),
      price_type: saleData.price_type || 'standard',
      delivery_responsible_type: saleData.delivery_responsible_type || 'agent',
      assigned_agent: getEntityId(saleData.assigned_agent),
      note: saleData.note || '',
    });

    const mappedItems = toList(saleData.items).map((item, index) => ({
      id: item.id || `${saleData.id}-${index}`,
      product: getItemProductId(item),
      mode: item.package_id ? PACKAGE_SALE_MODE : UNIT_SALE_MODE,
      quantity: item.package_id ? '1.00' : String(item.quantity ?? '1.00'),
      package: item.package_id || undefined,
      package_quantity: String(item.package_quantity ?? '1.00'),
      packageUnitsCount: String(item.package_units_count ?? ''),
      price: toMoney(item.price ?? item.selling_price ?? 0),
      manualPrice: false,
    }));

    setItems(mappedItems.length > 0 ? mappedItems : [newSaleItem()]);
  }, [saleData]);

  const calculateItemTotal = (item) => {
    const product = getProductById(products, item.product);
    return getSaleItemBaseQuantity(product, item) * Number(item.price || 0);
  };
  const calculateTotal = () => items.reduce((sum, item) => sum + calculateItemTotal(item), 0);
  const expensesTotal =
    saleData?.expenses_total ?? expenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const netAmount =
    saleData?.net_amount ?? Number(saleData?.total_amount || 0) - Number(expensesTotal || 0);

  const showApiErrors = (error, fallback = 'Ошибка при обновлении продажи') => {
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

    if (field === 'customer') {
      const customer = customers.find((current) => current.id === value);
      const nextPriceType = customer?.price_type || 'standard';
      setFormData((prev) => ({
        ...prev,
        customer: value,
        price_type: nextPriceType,
        assigned_agent:
          prev.delivery_responsible_type === 'agent'
            ? customer?.agent || prev.assigned_agent
            : prev.assigned_agent,
      }));
      setItems((prev) =>
        prev.map((item) => {
          if (!item.product) {
            return item;
          }

          const product = getProductById(products, item.product);
          return syncItemPricing(item, product, nextPriceType);
        })
      );
      return;
    }

    if (field === 'delivery_responsible_type') {
      const customer = customers.find((current) => current.id === formData.customer);
      setFormData((prev) => ({
        ...prev,
        delivery_responsible_type: value,
        assigned_agent: value === 'agent' ? prev.assigned_agent || customer?.agent : undefined,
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

  const handleItemChange = (itemId, field, value) => {
    setItems((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, [field]: value } : item))
    );
  };

  const addItem = () => {
    setItems((prev) => [...prev, newSaleItem()]);
  };

  const removeItem = (itemId) => {
    setItems((prev) => prev.filter((item) => item.id !== itemId));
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
    payment_type: formData.payment_type,
    on_credit: formData.on_credit,
    note: formData.note || '',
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

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!isDraft) {
      message.warning('Редактирование доступно только для черновиков');
      return;
    }

    if (!formData.date || !formData.warehouse) {
      message.error('Заполните дату и склад');
      return;
    }

    if (formData.delivery_responsible_type === 'agent' && !formData.assigned_agent) {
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
      message.error('В каждой позиции выберите товар, количество и цену');
      return;
    }

    try {
      await updateSale({ id, ...buildPayload() }).unwrap();
      message.success('Продажа обновлена');
      navigate('/sales');
    } catch (error) {
      console.error('Update sale error:', error);
      showApiErrors(error);
    }
  };

  const openExpenseModal = () => {
    expenseForm.setFieldsValue({
      date: today(),
      category: 'delivery',
      method: 'cash',
      cashbox: undefined,
      amount: '',
      note: '',
    });
    setIsExpenseModalOpen(true);
  };

  const handleCreateExpense = async (values) => {
    try {
      await createSaleExpense({
        sale: Number(id),
        cashbox: values.cashbox,
        date: values.date,
        category: values.category,
        method: values.method,
        amount: Number(values.amount || 0).toFixed(2),
        note: values.note || '',
      }).unwrap();
      message.success('Расход добавлен');
      setIsExpenseModalOpen(false);
      expenseForm.resetFields();
    } catch (error) {
      console.error('Create sale expense error:', error);
      showApiErrors(error, 'Ошибка при добавлении расхода');
    }
  };

  const handleDeleteExpense = async (expense) => {
    try {
      await deleteSaleExpense({ id: expense.id, sale: Number(id) }).unwrap();
      message.success('Расход удален');
    } catch (error) {
      console.error('Delete sale expense error:', error);
      showApiErrors(error, 'Ошибка при удалении расхода');
    }
  };

  if (isLoadingSale) {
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
        <Button variant="ghost" onClick={() => navigate('/sales')}>
          <ArrowLeft size={20} />
          Назад
        </Button>
      </div>

      <Card
        title={
          <div className={styles.titleSection}>
            <ShoppingCart className={styles.icon} />
            <h2 className={styles.title}>Редактирование продажи {saleData?.number || ''}</h2>
          </div>
        }
      >
        <form onSubmit={handleSubmit} className={styles.form}>
          {!isDraft && (
            <div className={styles.paymentHint}>
              Продажа в статусе {saleData?.status_display || saleData?.status}. После подтверждения
              редактирование на фронте заблокировано.
            </div>
          )}

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Основная информация</h3>
            <div className={styles.grid}>
              <Input
                type="date"
                value={formData.date}
                onChange={(event) => handleChange('date', event.target.value)}
                disabled={!isDraft || isSubmitting}
              />

              <Select
                placeholder="Клиент (необязательно)"
                value={formData.customer}
                onChange={(value) => handleChange('customer', value)}
                allowClear
                loading={isLoadingCustomers}
                disabled={!isDraft || isSubmitting}
                options={customers.map((customer) => ({
                  value: customer.id,
                  label: customer.name,
                }))}
              />

              <Select
                placeholder="Тип цены"
                value={formData.price_type}
                onChange={(value) => handleChange('price_type', value)}
                disabled={!isDraft || isSubmitting}
                options={PRICE_TYPE_OPTIONS}
              />

              <Select
                placeholder="Склад"
                value={formData.warehouse}
                onChange={(value) => handleChange('warehouse', value)}
                loading={isLoadingWarehouses}
                disabled={!isDraft || isSubmitting}
                options={warehouses.map((warehouse) => ({
                  value: warehouse.id,
                  label: warehouse.name,
                }))}
              />

              <Select
                placeholder="Ответственный за доставку"
                value={formData.delivery_responsible_type}
                onChange={(value) => handleChange('delivery_responsible_type', value)}
                disabled={!isDraft || isSubmitting}
                options={[
                  { value: 'agent', label: 'Агент' },
                  { value: 'pickup', label: 'Самовывоз' },
                ]}
              />

              {formData.delivery_responsible_type === 'agent' && (
                <Select
                  placeholder="Агент"
                  value={formData.assigned_agent}
                  onChange={(value) => handleChange('assigned_agent', value)}
                  loading={isLoadingUsers}
                  disabled={!isDraft || isSubmitting}
                  options={agents.map((agent) => ({
                    value: agent.id,
                    label:
                      agent.full_name ||
                      `${agent.first_name || ''} ${agent.last_name || ''}`.trim() ||
                      agent.email,
                  }))}
                />
              )}

              <Select
                placeholder="Тип оплаты"
                value={formData.payment_type}
                onChange={(value) => handleChange('payment_type', value)}
                disabled={!isDraft || isSubmitting}
                options={[
                  { value: 'cash', label: 'Наличные' },
                  { value: 'bank_transfer', label: 'Банковский перевод' },
                  { value: 'card', label: 'Карта' },
                  { value: 'other', label: 'Другое' },
                ]}
              />

              <Select
                placeholder="Продажа в долг"
                value={formData.on_credit}
                onChange={(value) => handleChange('on_credit', value)}
                disabled={!isDraft || isSubmitting}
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
              <Button
                htmlType="button"
                variant="outline"
                size="sm"
                onClick={addItem}
                disabled={!isDraft || isSubmitting}
              >
                <Plus size={16} />
                Добавить товар
              </Button>
            </div>

            <div className={styles.itemsTable}>
              <table>
                <thead>
                  <tr>
                    <th>Товар</th>
                    <th style={{ width: '220px' }}>Режим продажи</th>
                    <th style={{ width: '170px' }}>Количество</th>
                    <th style={{ width: '140px' }}>Цена</th>
                    <th style={{ width: '140px' }}>Сумма</th>
                    <th style={{ width: '50px' }} />
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const product = getProductById(products, item.product);
                    const packages = getActiveProductPackages(product);
                    const baseQuantity = getSaleItemBaseQuantity(product, item);
                    const unitLabel = product?.unit_display || product?.unit || 'ед.';

                    return (
                      <tr key={item.id}>
                        <td>
                          <Select
                            placeholder="Выберите товар"
                            value={item.product}
                            onChange={(value) => {
                              const nextProduct = getProductById(products, value);
                              const nextPackages = getActiveProductPackages(nextProduct);
                              const nextItem = syncItemPricing(
                                {
                                  ...item,
                                  product: value,
                                  mode: UNIT_SALE_MODE,
                                  quantity: '1.00',
                                  package: nextPackages[0]?.id,
                                  package_quantity: '1.00',
                                  packageUnitsCount: nextPackages[0]?.units_count || '',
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
                            disabled={!isDraft || isSubmitting}
                            style={{ width: '100%' }}
                            options={products.map((currentProduct) => ({
                              value: currentProduct.id,
                              label: currentProduct.name,
                            }))}
                          />
                          {product?.sku && <div className={styles.itemMeta}>SKU: {product.sku}</div>}
                        </td>
                        <td>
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
                              disabled={!isDraft || isSubmitting || !product}
                              options={[
                                { value: UNIT_SALE_MODE, label: 'Поштучно' },
                                {
                                  value: PACKAGE_SALE_MODE,
                                  label: 'Упаковкой',
                                  disabled: packages.length === 0,
                                },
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
                                disabled={!isDraft || isSubmitting || !product}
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
                              value={item.mode === PACKAGE_SALE_MODE ? item.package_quantity : item.quantity}
                              onChange={(event) => {
                                const field =
                                  item.mode === PACKAGE_SALE_MODE ? 'package_quantity' : 'quantity';
                                handleItemChange(item.id, field, event.target.value);
                              }}
                              disabled={!isDraft || isSubmitting}
                            />
                            <div className={styles.itemMeta}>
                              {item.mode === PACKAGE_SALE_MODE
                                ? `Со склада спишется ${baseQuantity.toLocaleString('ru-RU')} ${unitLabel}`
                                : unitLabel}
                            </div>
                          </div>
                        </td>
                        <td>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.price}
                            onChange={(event) => {
                              handleItemChange(item.id, 'price', event.target.value);
                              handleItemChange(item.id, 'manualPrice', true);
                            }}
                            disabled={!isDraft || isSubmitting}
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
                              disabled={!isDraft || isSubmitting}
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

            <div className={styles.totalSection}>
              <span className={styles.totalLabel}>Итого:</span>
              <span className={styles.totalValue}>{calculateTotal().toLocaleString('ru-RU')} KGS</span>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Примечание</h3>
            <textarea
              placeholder="Дополнительная информация"
              value={formData.note}
              onChange={(event) => handleChange('note', event.target.value)}
              className={styles.textarea}
              rows={3}
              disabled={!isDraft || isSubmitting}
            />
          </div>

          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <div className={styles.titleSection}>
                <WalletCards className={styles.icon} />
                <h3 className={styles.sectionTitle}>Прочие расходы</h3>
              </div>
              <Button htmlType="button" variant="outline" size="sm" onClick={openExpenseModal}>
                <Plus size={16} />
                Добавить расход
              </Button>
            </div>

            <div className={styles.totalSection}>
              <span>Продажа: <strong>{formatAmount(saleData?.total_amount ?? calculateTotal())}</strong></span>
              <span>Расходы: <strong>{formatAmount(expensesTotal)}</strong></span>
              <span>Чистая сумма: <strong>{formatAmount(netAmount)}</strong></span>
            </div>

            <div className={styles.itemsTable}>
              {isLoadingExpenses ? (
                <div style={{ textAlign: 'center', padding: '32px' }}>
                  <Spin />
                </div>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Дата</th>
                      <th>Категория</th>
                      <th>Касса</th>
                      <th>Метод</th>
                      <th>Сумма</th>
                      <th>Примечание</th>
                      <th style={{ width: '50px' }} />
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.length === 0 ? (
                      <tr>
                        <td colSpan="7" style={{ textAlign: 'center', color: '#6b7280' }}>
                          Расходов по продаже пока нет
                        </td>
                      </tr>
                    ) : (
                      expenses.map((expense) => (
                        <tr key={expense.id}>
                          <td>{new Date(expense.date).toLocaleDateString('ru-RU')}</td>
                          <td>{expense.category_display || expenseCategoryOptions.find((item) => item.value === expense.category)?.label || expense.category}</td>
                          <td>{expense.cashbox_name || '-'}</td>
                          <td>{paymentMethodOptions.find((item) => item.value === expense.method)?.label || expense.method || '-'}</td>
                          <td className={styles.itemTotal}>{formatAmount(expense.amount)}</td>
                          <td>{expense.note || '-'}</td>
                          <td>
                            <Popconfirm
                              title="Удалить расход?"
                              okText="Удалить"
                              cancelText="Отмена"
                              onConfirm={() => handleDeleteExpense(expense)}
                            >
                              <Button htmlType="button" variant="ghost" size="icon" danger loading={isDeletingExpense}>
                                <Trash2 size={18} />
                              </Button>
                            </Popconfirm>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <div className={styles.actions}>
            <Button htmlType="submit" loading={isSubmitting} disabled={!isDraft}>
              Сохранить изменения
            </Button>
            <Button htmlType="button" variant="outline" onClick={() => navigate('/sales')} disabled={isSubmitting}>
              Отмена
            </Button>
          </div>
        </form>
      </Card>

      <Modal
        title="Добавить расход по продаже"
        open={isExpenseModalOpen}
        onCancel={() => setIsExpenseModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={expenseForm} layout="vertical" onFinish={handleCreateExpense}>
          <Form.Item name="date" label="Дата" rules={[{ required: true, message: 'Выберите дату' }]}>
            <Input type="date" disabled={isCreatingExpense} />
          </Form.Item>
          <Form.Item name="category" label="Категория" rules={[{ required: true, message: 'Выберите категорию' }]}>
            <Select options={expenseCategoryOptions} disabled={isCreatingExpense} />
          </Form.Item>
          <Form.Item name="cashbox" label="Касса" rules={[{ required: true, message: 'Выберите кассу' }]}>
            <Select
              loading={isLoadingCashboxes}
              disabled={isCreatingExpense}
              options={cashboxes.map((cashbox) => ({ value: cashbox.id, label: cashbox.name }))}
            />
          </Form.Item>
          <Form.Item name="method" label="Способ оплаты" rules={[{ required: true, message: 'Выберите способ оплаты' }]}>
            <Select options={paymentMethodOptions} disabled={isCreatingExpense} />
          </Form.Item>
          <Form.Item name="amount" label="Сумма" rules={[{ required: true, message: 'Введите сумму' }]}>
            <Input type="number" min="0.01" step="0.01" disabled={isCreatingExpense} />
          </Form.Item>
          <Form.Item name="note" label="Примечание">
            <Input placeholder="Например: доставка клиенту" disabled={isCreatingExpense} />
          </Form.Item>
          <Button htmlType="submit" loading={isCreatingExpense}>
            Добавить расход
          </Button>
        </Form>
      </Modal>
    </div>
  );
};

export default SaleEditPage;
