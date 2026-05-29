import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Select, Spin, message } from 'antd';
import { ArrowLeft, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui';
import { useGetProductsQuery } from '@/api/productApi';
import { useGetPurchaseByIdQuery, useUpdatePurchaseMutation } from '@/api/purchaseApi';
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
const getEntityId = (value) => value?.id || value || undefined;
const getItemProductId = (item) => getEntityId(item.product);

const SelectField = ({ label, ...props }) => (
  <div className={styles.inputGroup}>
    <label className={styles.label}>{label}</label>
    <Select {...props} />
  </div>
);

const PurchaseEditPage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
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

  const { data: purchaseData, isLoading: isLoadingPurchase } = useGetPurchaseByIdQuery(id);
  const { data: suppliersData, isLoading: isLoadingSuppliers } = useGetSuppliersQuery();
  const { data: warehousesData, isLoading: isLoadingWarehouses } = useGetWarehousesQuery({
    page_size: 200,
  });
  const { data: productsData, isLoading: isLoadingProducts } = useGetProductsQuery({ page_size: 200 });
  const [updatePurchase, { isLoading: isUpdating }] = useUpdatePurchaseMutation();

  const suppliers = toList(suppliersData);
  const warehouses = toList(warehousesData);
  const products = toList(productsData);
  const isDraft = purchaseData?.status === 'draft';
  const isSubmitting = isUpdating;

  useEffect(() => {
    if (!purchaseData) {
      return;
    }

    setFormData({
      date: purchaseData.date || '',
      supplier: getEntityId(purchaseData.supplier),
      warehouse: getEntityId(purchaseData.warehouse),
      payment_type: purchaseData.payment_type || 'cash',
      on_credit: Boolean(purchaseData.on_credit),
      note: purchaseData.note || '',
      warehouse_note: purchaseData.warehouse_note || '',
    });

    const mappedItems = toList(purchaseData.items).map((item, index) => ({
      id: item.id || `${purchaseData.id}-${index}`,
      product: getItemProductId(item),
      quantity: String(item.quantity ?? '1.00'),
      price: toMoney(item.price ?? item.purchase_price ?? 0),
    }));

    setItems(mappedItems.length > 0 ? mappedItems : [newPurchaseItem()]);
  }, [purchaseData]);

  const calculateItemTotal = (item) => Number(item.quantity || 0) * Number(item.price || 0);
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

  const handleItemChange = (itemId, field, value) => {
    setItems((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, [field]: value } : item))
    );
  };

  const addItem = () => setItems((prev) => [...prev, newPurchaseItem()]);
  const removeItem = (itemId) => setItems((prev) => prev.filter((item) => item.id !== itemId));

  const buildPayload = () => ({
    date: formData.date,
    supplier: formData.supplier,
    warehouse: formData.warehouse,
    payment_type: formData.payment_type,
    on_credit: formData.on_credit,
    note: formData.note || '',
    warehouse_note: formData.warehouse_note || '',
    items: items.map((item) => ({
      product: item.product,
      quantity: toMoney(item.quantity),
      price: toMoney(item.price),
    })),
  });

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!isDraft) {
      message.warning('Редактирование доступно только для черновиков');
      return;
    }

    if (!formData.date || !formData.supplier || !formData.warehouse) {
      message.error('Заполните дату, поставщика и склад');
      return;
    }

    const hasInvalidItem = items.some(
      (item) => !item.product || Number(item.quantity) <= 0 || Number(item.price) < 0
    );

    if (hasInvalidItem) {
      message.error('Проверьте товары, количество и цену');
      return;
    }

    try {
      await updatePurchase({ id, ...buildPayload() }).unwrap();
      message.success('Закупка обновлена');
      navigate('/purchases');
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
          {!isDraft && (
            <div className={styles.paymentHint}>
              Закупка уже не в статусе черновика, поэтому редактирование на фронте заблокировано.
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
                disabled={!isDraft || isSubmitting}
              />

              <SelectField
                label="Поставщик"
                value={formData.supplier}
                onChange={(value) => handleChange('supplier', value)}
                loading={isLoadingSuppliers}
                disabled={!isDraft || isSubmitting}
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
                disabled={!isDraft || isSubmitting}
                options={warehouses.map((warehouse) => ({
                  value: warehouse.id,
                  label: warehouse.name,
                }))}
              />

              <SelectField
                label="Тип оплаты"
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

              <SelectField
                label="Закупка в долг"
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
              <Button htmlType="button" variant="outline" size="sm" onClick={addItem} disabled={!isDraft || isSubmitting}>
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
                    <th style={{ width: '50px' }} />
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
                            if (product?.purchase_price) {
                              handleItemChange(item.id, 'price', toMoney(product.purchase_price));
                            }
                          }}
                          loading={isLoadingProducts}
                          disabled={!isDraft || isSubmitting}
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
                          disabled={!isDraft || isSubmitting}
                        />
                      </td>
                      <td>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.price}
                          onChange={(event) => handleItemChange(item.id, 'price', event.target.value)}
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
            <Input.TextArea
              label="Комментарий менеджера"
              placeholder="Комментарий менеджера"
              value={formData.note}
              onChange={(event) => handleChange('note', event.target.value)}
              className={styles.textarea}
              rows={3}
              disabled={!isDraft || isSubmitting}
            />
            <Input.TextArea
              label="Комментарий для склада"
              placeholder="Комментарий для склада"
              value={formData.warehouse_note}
              onChange={(event) => handleChange('warehouse_note', event.target.value)}
              className={styles.textarea}
              rows={3}
              disabled={!isDraft || isSubmitting}
            />
          </div>

          <div className={styles.actions}>
            <Button htmlType="submit" loading={isSubmitting} disabled={!isDraft}>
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
