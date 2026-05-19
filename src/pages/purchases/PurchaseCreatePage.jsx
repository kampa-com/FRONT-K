import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Select, message } from 'antd';
import { Button, Input, Card } from '@/components/ui';
import { ShoppingBag, ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { useCreatePaymentMutation, useGetCashboxesQuery } from '@/api/financeApi';
import { useGetProductsQuery } from '@/api/productApi';
import {
  useConfirmPurchaseMutation,
  useCreatePurchaseMutation,
} from '@/api/purchaseApi';
import { useGetSuppliersQuery } from '@/api/supplierApi';
import { useGetWarehousesQuery } from '@/api/warehouseApi';
import styles from '../sales/SaleCreatePage.module.scss';

const newPurchaseItem = () => ({
  id: Date.now() + Math.random(),
  product: undefined,
  quantity: '1.00',
  price: '0.00',
});

const toMoney = (value) => Number(value || 0).toFixed(2);
const toList = (data) => (Array.isArray(data) ? data : data?.results || []);

const PurchaseCreatePage = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    supplier: undefined,
    warehouse: undefined,
    paymentAmount: '0.00',
    paymentCashbox: undefined,
    paymentMethod: 'cash',
    note: '',
    on_credit: false,
  });
  const [items, setItems] = useState([newPurchaseItem()]);

  const { data: suppliersData, isLoading: isLoadingSuppliers } = useGetSuppliersQuery();
  const { data: cashboxesData, isLoading: isLoadingCashboxes } = useGetCashboxesQuery();
  const { data: warehousesData, isLoading: isLoadingWarehouses } = useGetWarehousesQuery();
  const { data: productsData, isLoading: isLoadingProducts } = useGetProductsQuery({ page_size: 100 });
  const [createPurchase, { isLoading: isCreating }] = useCreatePurchaseMutation();
  const [confirmPurchase, { isLoading: isConfirming }] = useConfirmPurchaseMutation();
  const [createPayment, { isLoading: isCreatingPayment }] = useCreatePaymentMutation();

  const suppliers = toList(suppliersData);
  const cashboxes = toList(cashboxesData);
  const warehouses = toList(warehousesData);
  const products = toList(productsData);
  const isSubmitting = isCreating || isConfirming || isCreatingPayment;

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleItemChange = (id, field, value) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const addItem = () => {
    setItems((prev) => [...prev, newPurchaseItem()]);
  };

  const removeItem = (id) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const calculateItemTotal = (item) => Number(item.quantity || 0) * Number(item.price || 0);
  const calculateTotal = () => items.reduce((sum, item) => sum + calculateItemTotal(item), 0);

  const showApiErrors = (error, fallback = 'Ошибка при создании закупки') => {
    if (error.data) {
      Object.entries(error.data).forEach(([field, errors]) => {
        message.error(`${field}: ${Array.isArray(errors) ? errors[0] : errors}`);
      });
    } else {
      message.error(fallback);
    }
  };

  const buildPayload = () => ({
    date: formData.date,
    supplier: formData.supplier,
    warehouse: formData.warehouse,
    payment_type: formData.paymentMethod,
    note: formData.note || '',
    on_credit: formData.on_credit,
    items: items.map((item) => ({
      product: item.product,
      quantity: toMoney(item.quantity),
      price: toMoney(item.price),
    })),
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
    const shouldConfirm = event.nativeEvent.submitter?.value === 'confirm';

    if (!formData.date || !formData.supplier || !formData.warehouse) {
      message.error('Заполните дату, поставщика и склад');
      return;
    }

    const hasInvalidItem = items.some(
      (item) => !item.product || Number(item.quantity) <= 0 || Number(item.price) < 0
    );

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
      message.error('Сумма оплаты не может быть больше итога закупки');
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

      const balance = total - paymentAmount;

      if (paymentAmount > 0 && balance > 0) {
        message.success(`Закупка создана. Оплачено ${toMoney(paymentAmount)}, долг поставщику ${toMoney(balance)}`);
      } else if (paymentAmount >= total && total > 0) {
        message.success('Закупка создана и полностью оплачена');
      } else if (shouldConfirm) {
        message.success('Закупка создана и подтверждена. Оплаты нет, сумма ушла в долг поставщику');
      } else {
        message.success('Закупка создана. Оплаты нет, сумма ушла в долг поставщику');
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
            <h2 className={styles.title}>Создание закупки</h2>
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

              <Select
                placeholder="Поставщик"
                value={formData.supplier}
                onChange={(value) => handleChange('supplier', value)}
                loading={isLoadingSuppliers}
                disabled={isSubmitting}
                options={suppliers.map((supplier) => ({
                  value: supplier.id,
                  label: supplier.name,
                }))}
              />

              <Select
                placeholder="Склад"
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
              Если поставщику не платили сейчас, оставьте сумму 0. Долг будет равен итогу закупки.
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
                Долг поставщику:{' '}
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

            <div className={styles.itemsTable}>
              <table>
                <thead>
                  <tr>
                    <th>Товар</th>
                    <th style={{ width: '120px' }}>Количество</th>
                    <th style={{ width: '140px' }}>Цена</th>
                    <th style={{ width: '140px' }}>Сумма</th>
                    <th style={{ width: '50px' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <Select
                          placeholder="Выберите товар"
                          value={item.product}
                          onChange={(value) => {
                            const product = products.find((current) => current.id === value);
                            handleItemChange(item.id, 'product', value);
                            handleItemChange(
                              item.id,
                              'price',
                              product?.purchase_price ? toMoney(product.purchase_price) : item.price
                            );
                          }}
                          loading={isLoadingProducts}
                          disabled={isSubmitting}
                          style={{ width: '100%' }}
                          options={products.map((product) => ({
                            value: product.id,
                            label: product.name,
                          }))}
                        />
                      </td>
                      <td>
                        <Input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={item.quantity}
                          onChange={(event) => handleItemChange(item.id, 'quantity', event.target.value)}
                          disabled={isSubmitting}
                        />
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
                        {calculateItemTotal(item).toLocaleString('ru-RU')} KGS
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
                  ))}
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
              Сохранить черновик
            </Button>
            <Button type="primary" htmlType="submit" value="confirm" loading={isSubmitting}>
              Создать и подтвердить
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

export default PurchaseCreatePage;
