import { useEffect, useMemo, useState } from 'react';
import { Drawer, Grid, Modal, Pagination, Popconfirm, Select, Spin, message } from 'antd';
import {
  ArrowLeftRight,
  CheckCircle2,
  Edit3,
  Eye,
  Plus,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { Button, Card, Input } from '@/components/ui';
import { useGetProductsQuery } from '@/api/productApi';
import {
  useCancelSupplierReturnMutation,
  useConfirmSupplierReturnMutation,
  useCreateSupplierReturnMutation,
  useGetSupplierReturnByIdQuery,
  useGetSupplierReturnsQuery,
  useUpdateSupplierReturnMutation,
} from '@/api/supplierReturnApi';
import { useGetSuppliersQuery } from '@/api/supplierApi';
import { useGetWarehousesQuery } from '@/api/warehouseApi';
import { getRows, getTotal } from '@/utils/apiList';
import { getProductStock, isLowStock } from '@/utils/productStock';
import {
  getActiveProductPackages,
  getPackagePurchaseUnitPrice,
  getPurchaseItemBaseQuantity,
  PACKAGE_PURCHASE_MODE,
  UNIT_PURCHASE_MODE,
} from '@/utils/productPackages';
import styles from '../sales/SaleReturnListPage.module.scss';
import { today } from '@utils/date';

const toMoney = (value) => Number(value || 0).toFixed(2);
const formatDate = (date) => (date ? new Date(date).toLocaleDateString('ru-RU') : '-');
const formatAmount = (value) =>
  `${Number(value || 0).toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} сом`;

const statusLabels = {
  draft: 'Черновик',
  confirmed: 'Подтвержден',
  cancelled: 'Отменен',
};

const getStatusLabel = (status, statusDisplay) => statusLabels[status] || statusDisplay || status || '-';

const getStatusClass = (status) =>
  ({
    draft: styles.statusDraft,
    confirmed: styles.statusConfirmed,
    cancelled: styles.statusCancelled,
  }[status] || styles.statusDraft);

const getEntityId = (value) => value?.id || value || undefined;

const newReturnItem = () => ({
  id: Date.now() + Math.random(),
  product: undefined,
  mode: UNIT_PURCHASE_MODE,
  quantity: '1.00',
  package: undefined,
  package_quantity: '1.00',
  packageUnitsCount: '',
  price: '0.00',
  reason: '',
});

const getWarehouseId = (value) => value?.id || value || undefined;

const showApiErrors = (error, fallback) => {
  if (error?.data && typeof error.data === 'object' && !error.data.detail) {
    Object.entries(error.data).forEach(([field, errors]) => {
      message.error(`${field}: ${Array.isArray(errors) ? errors[0] : errors}`);
    });
    return;
  }

  message.error(error?.data?.detail || fallback);
};

const SupplierReturnListPage = () => {
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReturn, setEditingReturn] = useState(null);
  const [selectedReturnId, setSelectedReturnId] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [formData, setFormData] = useState({
    date: today(),
    supplier: undefined,
    warehouse: undefined,
    note: '',
  });
  const [items, setItems] = useState([newReturnItem()]);

  const queryParams = useMemo(() => ({ page, page_size: pageSize }), [page, pageSize]);

  const { data: supplierReturnsData, isLoading, error } = useGetSupplierReturnsQuery(queryParams);
  const { data: suppliersData, isLoading: isLoadingSuppliers } = useGetSuppliersQuery({ page_size: 200 });
  const { data: warehousesData, isLoading: isLoadingWarehouses } = useGetWarehousesQuery({
    page_size: 200,
  });
  const { data: productsData, isLoading: isLoadingProducts } = useGetProductsQuery({
    page_size: 200,
    is_active: true,
    ...(formData.warehouse ? { warehouse: formData.warehouse } : {}),
  });
  const { data: selectedReturnData, isFetching: isFetchingReturn } = useGetSupplierReturnByIdQuery(
    selectedReturnId,
    { skip: !selectedReturnId }
  );

  const [createSupplierReturn, { isLoading: isCreating }] = useCreateSupplierReturnMutation();
  const [updateSupplierReturn, { isLoading: isUpdating }] = useUpdateSupplierReturnMutation();
  const [confirmSupplierReturn, { isLoading: isConfirming }] = useConfirmSupplierReturnMutation();
  const [cancelSupplierReturn, { isLoading: isCancelling }] = useCancelSupplierReturnMutation();

  const supplierReturns = getRows(supplierReturnsData);
  const totalReturns = getTotal(supplierReturnsData);
  const suppliers = getRows(suppliersData);
  const warehouses = getRows(warehousesData);
  const products = getRows(productsData);
  const isSubmitting = isCreating || isUpdating;
  const canEditModal = !editingReturn || editingReturn.status === 'draft';

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке возвратов поставщику');
    }
  }, [error]);

  const resetForm = () => {
    setEditingReturn(null);
    setFormData({
      date: today(),
      supplier: undefined,
      warehouse: undefined,
      note: '',
    });
    setItems([newReturnItem()]);
  };

  const openCreateModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const openEditModal = (supplierReturn) => {
    setEditingReturn(supplierReturn);
    setFormData({
      date: supplierReturn.date || today(),
      supplier: getEntityId(supplierReturn.supplier),
      warehouse: getWarehouseId(supplierReturn.warehouse),
      note: supplierReturn.note || '',
    });
    setItems(
      getRows(supplierReturn.items).length
        ? getRows(supplierReturn.items).map((item) => ({
            id: item.id || Date.now() + Math.random(),
            product: getEntityId(item.product),
            mode: item.package_id || item.package ? PACKAGE_PURCHASE_MODE : UNIT_PURCHASE_MODE,
            quantity: String(item.quantity ?? '1.00'),
            package: item.package_id || getEntityId(item.package),
            package_quantity: String(item.package_quantity ?? '1.00'),
            packageUnitsCount: String(item.package_units_count ?? ''),
            price: toMoney(item.price ?? item.purchase_price),
            reason: item.reason || '',
          }))
        : [newReturnItem()]
    );
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    resetForm();
  };

  const handleFormChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));

    if (field === 'warehouse') {
      setItems([newReturnItem()]);
    }
  };

  const handleItemChange = (id, field, value) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, [field]: value } : item)));
  };

  const addItem = () => {
    setItems((prev) => [...prev, newReturnItem()]);
  };

  const removeItem = (id) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const calculateItemTotal = (item) => {
    const product = products.find((current) => String(current.id) === String(item.product));
    return getPurchaseItemBaseQuantity(product, item) * Number(item.price || 0);
  };
  const calculateTotal = () => items.reduce((sum, item) => sum + calculateItemTotal(item), 0);

  const buildPayload = () => ({
    date: formData.date,
    supplier: formData.supplier,
    warehouse: formData.warehouse,
    note: formData.note || '',
    items: items.map((item) =>
      item.mode === PACKAGE_PURCHASE_MODE
        ? {
            product: item.product,
            package: item.package,
            package_quantity: toMoney(item.package_quantity),
            price: toMoney(item.price),
            reason: item.reason || '',
          }
        : {
            product: item.product,
            quantity: toMoney(item.quantity),
            price: toMoney(item.price),
            reason: item.reason || '',
          }
    ),
  });

  const validateForm = () => {
    if (!formData.date || !formData.supplier || !formData.warehouse) {
      message.error('Заполните дату, поставщика и склад');
      return false;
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
      message.error('В каждой позиции выберите товар, количество и цену');
      return false;
    }

    const stockOverflowItem = items.find((item) => {
      const product = products.find((current) => String(current.id) === String(item.product));
      const stock = getProductStock(product);
      return stock !== null && getPurchaseItemBaseQuantity(product, item) > stock;
    });

    if (stockOverflowItem) {
      const product = products.find((current) => String(current.id) === String(stockOverflowItem.product));
      const stock = getProductStock(product);
      message.error(
        `Недостаточно остатка для "${product?.name || 'товара'}". Доступно: ${stock}, требуется: ${getPurchaseItemBaseQuantity(product, stockOverflowItem)}`
      );
      return false;
    }

    return true;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const shouldConfirm = event.nativeEvent.submitter?.value === 'confirm';

    if (!validateForm()) {
      return;
    }

    try {
      const savedReturn = editingReturn
        ? await updateSupplierReturn({ id: editingReturn.id, ...buildPayload() }).unwrap()
        : await createSupplierReturn(buildPayload()).unwrap();

      if (shouldConfirm) {
        await confirmSupplierReturn(savedReturn.id).unwrap();
        message.success('Возврат поставщику создан и подтвержден');
      } else {
        message.success(editingReturn ? 'Возврат поставщику обновлен' : 'Возврат поставщику создан');
      }

      closeModal();
    } catch (submitError) {
      console.error('Save supplier return error:', submitError);
      showApiErrors(submitError, 'Ошибка при сохранении возврата поставщику');
    }
  };

  const handleConfirm = async (id) => {
    try {
      await confirmSupplierReturn(id).unwrap();
      message.success('Возврат поставщику подтвержден');
    } catch (confirmError) {
      console.error('Confirm supplier return error:', confirmError);
      showApiErrors(confirmError, 'Ошибка при подтверждении возврата поставщику');
    }
  };

  const handleCancel = async (id) => {
    try {
      await cancelSupplierReturn(id).unwrap();
      message.success('Возврат поставщику отменен');
    } catch (cancelError) {
      console.error('Cancel supplier return error:', cancelError);
      showApiErrors(cancelError, 'Ошибка при отмене возврата поставщику');
    }
  };

  const selectedReturn =
    selectedReturnData || supplierReturns.find((supplierReturn) => supplierReturn.id === selectedReturnId);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <RotateCcw className={styles.icon} />
          <h1 className={styles.title}>Возвраты поставщику</h1>
        </div>
        <Button onClick={openCreateModal}>
          <Plus size={20} />
          Создать возврат
        </Button>
      </div>

      <Card>
        {isLoading ? (
          <div style={{ textAlign: 'center', padding: 'var(--space-state)' }}>
            <Spin size="large" />
          </div>
        ) : supplierReturns.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 'var(--space-state)', color: 'var(--text-muted)' }}>
            Возвратов поставщику пока нет
          </div>
        ) : (
          <>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Номер</th>
                    <th>Дата</th>
                    <th>Поставщик</th>
                    <th>Склад</th>
                    <th>Позиций</th>
                    <th>Сумма</th>
                    <th>Статус</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {supplierReturns.map((supplierReturn) => (
                    <tr key={supplierReturn.id}>
                      <td data-label="Номер" className={styles.number}>{supplierReturn.number}</td>
                      <td data-label="Дата">{formatDate(supplierReturn.date)}</td>
                      <td data-label="Поставщик">{supplierReturn.supplier_name || supplierReturn.supplier?.name || '-'}</td>
                      <td data-label="Склад">{supplierReturn.warehouse_name || supplierReturn.warehouse?.name || '-'}</td>
                      <td data-label="Позиций">{getRows(supplierReturn.items).length}</td>
                      <td data-label="Сумма">{formatAmount(supplierReturn.total_amount)}</td>
                      <td data-label="Статус">
                        <span className={`${styles.statusBadge} ${getStatusClass(supplierReturn.status)}`}>
                          {getStatusLabel(supplierReturn.status, supplierReturn.status_display)}
                        </span>
                      </td>
                      <td data-label="Действия">
                        <div className={styles.actions}>
                          <Button variant="ghost" size="icon" onClick={() => setSelectedReturnId(supplierReturn.id)}>
                            <Eye size={18} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={supplierReturn.status !== 'draft'}
                            onClick={() => openEditModal(supplierReturn)}
                          >
                            <Edit3 size={18} />
                          </Button>
                          <Popconfirm
                            title="Подтвердить возврат поставщику?"
                            okText="Подтвердить"
                            cancelText="Отмена"
                            disabled={supplierReturn.status !== 'draft'}
                            onConfirm={() => handleConfirm(supplierReturn.id)}
                          >
                            <Button
                              variant="ghost"
                              size="icon"
                              loading={isConfirming}
                              disabled={supplierReturn.status !== 'draft'}
                            >
                              <CheckCircle2 size={18} />
                            </Button>
                          </Popconfirm>
                          <Popconfirm
                            title="Отменить черновик возврата?"
                            okText="Отменить"
                            cancelText="Назад"
                            disabled={supplierReturn.status !== 'draft'}
                            onConfirm={() => handleCancel(supplierReturn.id)}
                          >
                            <Button
                              variant="ghost"
                              size="icon"
                              danger
                              loading={isCancelling}
                              disabled={supplierReturn.status !== 'draft'}
                            >
                              <XCircle size={18} />
                            </Button>
                          </Popconfirm>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--space-md)' }}>
              <Pagination
                current={page}
                pageSize={pageSize}
                total={totalReturns}
                showSizeChanger
                onChange={(nextPage, nextPageSize) => {
                  setPage(nextPage);
                  setPageSize(nextPageSize);
                }}
              />
            </div>
          </>
        )}
      </Card>

      <Modal
        title={editingReturn ? `Возврат ${editingReturn.number}` : 'Новый возврат поставщику'}
        open={isModalOpen}
        onCancel={closeModal}
        footer={null}
        width={isMobile ? '100%' : 1000}
        style={isMobile ? { top: 12, paddingBottom: 12 } : undefined}
        destroyOnHidden
      >
        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Основная информация</h3>
            <div className={styles.formGrid}>
              <Input
                type="date"
                value={formData.date}
                disabled={!canEditModal || isSubmitting}
                onChange={(event) => handleFormChange('date', event.target.value)}
              />
              <Select
                placeholder="Поставщик"
                showSearch
                optionFilterProp="label"
                value={formData.supplier}
                loading={isLoadingSuppliers}
                disabled={!canEditModal || isSubmitting}
                onChange={(value) => handleFormChange('supplier', value)}
                options={suppliers.map((supplier) => ({
                  value: supplier.id,
                  label: supplier.name,
                }))}
              />
              <Select
                placeholder="Склад"
                value={formData.warehouse}
                loading={isLoadingWarehouses}
                disabled={!canEditModal || isSubmitting}
                onChange={(value) => handleFormChange('warehouse', value)}
                options={warehouses.map((warehouse) => ({
                  value: warehouse.id,
                  label: warehouse.name,
                }))}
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
                disabled={!canEditModal || isSubmitting || !formData.warehouse}
              >
                <Plus size={16} />
                Добавить товар
              </Button>
            </div>

            <div className={styles.itemsTable}>
              <table>
                <thead>
                  <tr>
                    <th>Товар на складе</th>
                    <th style={{ width: '190px' }}>Режим</th>
                    <th style={{ width: '150px' }}>Количество</th>
                    <th style={{ width: '140px' }}>Цена</th>
                    <th>Причина</th>
                    <th style={{ width: '140px' }}>Сумма</th>
                    <th style={{ width: '52px' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const product = products.find((current) => String(current.id) === String(item.product));
                    const stock = getProductStock(product);
                    const unitLabel = product?.unit_display || product?.unit || 'ед.';
                    const packages = getActiveProductPackages(product);
                    const baseQuantity = getPurchaseItemBaseQuantity(product, item);

                    return (
                      <tr key={item.id}>
                        <td data-label="Товар">
                          <Select
                            placeholder={formData.warehouse ? 'Выберите товар' : 'Сначала выберите склад'}
                            value={item.product}
                            loading={isLoadingProducts}
                            disabled={!canEditModal || isSubmitting || !formData.warehouse}
                            style={{ width: '100%' }}
                            optionFilterProp="label"
                            showSearch
                            onChange={(value) => {
                              const selectedProduct = products.find(
                                (current) => String(current.id) === String(value)
                              );
                              const selectedPackages = getActiveProductPackages(selectedProduct);
                              setItems((prev) =>
                                prev.map((current) =>
                                  current.id === item.id
                                    ? {
                                        ...current,
                                        product: value,
                                        mode: UNIT_PURCHASE_MODE,
                                        quantity: '1.00',
                                        package: selectedPackages[0]?.id,
                                        package_quantity: '1.00',
                                        packageUnitsCount: selectedPackages[0]?.units_count || '',
                                        price: toMoney(selectedProduct?.purchase_price ?? current.price),
                                      }
                                    : current
                                )
                              );
                            }}
                            options={products.map((currentProduct) => ({
                              value: currentProduct.id,
                              label: `${currentProduct.name}${currentProduct.sku ? ` - ${currentProduct.sku}` : ''}`,
                            }))}
                          />
                          {(product?.sku || stock !== null) && (
                            <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 2 }}>
                              {product?.sku && <div className={styles.muted}>SKU: {product.sku}</div>}
                              {stock !== null && (
                                <div className={styles.muted} style={isLowStock(stock) ? { color: 'var(--danger)', fontWeight: 700 } : undefined}>
                                  Остаток: {stock.toLocaleString('ru-RU')} {unitLabel}
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                        <td data-label="Режим">
                          <div>
                            <Select
                              value={item.mode}
                              disabled={!canEditModal || isSubmitting || !product}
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
                                value={item.package}
                                placeholder="Упаковка"
                                disabled={!canEditModal || isSubmitting}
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
                                options={packages.map((pkg) => ({
                                  value: pkg.id,
                                  label: `${pkg.name} (${pkg.units_count} ${unitLabel})`,
                                }))}
                                style={{ width: '100%', marginTop: 6 }}
                              />
                            )}
                          </div>
                        </td>
                        <td data-label="Количество">
                          <div>
                            <Input
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={
                                item.mode === PACKAGE_PURCHASE_MODE
                                  ? item.package_quantity
                                  : item.quantity
                              }
                              disabled={!canEditModal || isSubmitting}
                              onChange={(event) =>
                                handleItemChange(
                                  item.id,
                                  item.mode === PACKAGE_PURCHASE_MODE
                                    ? 'package_quantity'
                                    : 'quantity',
                                  event.target.value
                                )
                              }
                            />
                            {item.mode === PACKAGE_PURCHASE_MODE && (
                              <div className={styles.muted}>
                                Со склада: {baseQuantity.toLocaleString('ru-RU')} {unitLabel}
                              </div>
                            )}
                          </div>
                        </td>
                        <td data-label="Цена">
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.price}
                            disabled={!canEditModal || isSubmitting}
                            onChange={(event) => handleItemChange(item.id, 'price', event.target.value)}
                          />
                        </td>
                        <td data-label="Причина">
                          <Input
                            value={item.reason}
                            placeholder="Например: брак"
                            disabled={!canEditModal || isSubmitting}
                            onChange={(event) => handleItemChange(item.id, 'reason', event.target.value)}
                          />
                        </td>
                        <td data-label="Сумма" className={styles.itemTotal}>{formatAmount(calculateItemTotal(item))}</td>
                        <td data-label="Действие">
                          {items.length > 1 && (
                            <Button
                              htmlType="button"
                              variant="ghost"
                              size="icon"
                              disabled={!canEditModal || isSubmitting}
                              onClick={() => removeItem(item.id)}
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
              <span>Итого:</span>
              <span className={styles.totalValue}>{formatAmount(calculateTotal())}</span>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Комментарий</h3>
            <textarea
              className={styles.textarea}
              value={formData.note}
              placeholder="Комментарий к возврату"
              disabled={!canEditModal || isSubmitting}
              onChange={(event) => handleFormChange('note', event.target.value)}
            />
          </div>

          <div className={styles.actions}>
            <Button htmlType="submit" loading={isSubmitting} disabled={!canEditModal}>
              {editingReturn ? 'Сохранить изменения' : 'Сохранить черновик'}
            </Button>
            <Button htmlType="submit" value="confirm" loading={isSubmitting} disabled={!canEditModal}>
              {editingReturn ? 'Сохранить и подтвердить' : 'Создать и подтвердить'}
            </Button>
            <Button htmlType="button" variant="outline" disabled={isSubmitting} onClick={closeModal}>
              Отмена
            </Button>
          </div>
        </form>
      </Modal>

      <Drawer
        title="Возврат поставщику"
        open={Boolean(selectedReturnId)}
        onClose={() => setSelectedReturnId(null)}
        width={isMobile ? '100%' : 720}
      >
        {isFetchingReturn && !selectedReturn ? (
          <div style={{ textAlign: 'center', padding: 'var(--space-state)' }}>
            <Spin size="large" />
          </div>
        ) : selectedReturn ? (
          <div className={styles.form}>
            <div className={styles.drawerHeader}>
              <div>
                <div className={styles.number}>{selectedReturn.number}</div>
                <div className={styles.muted}>от {formatDate(selectedReturn.date)}</div>
              </div>
              <span className={`${styles.statusBadge} ${getStatusClass(selectedReturn.status)}`}>
                {getStatusLabel(selectedReturn.status, selectedReturn.status_display)}
              </span>
            </div>

            <div className={styles.formGrid}>
              <div>
                <div className={styles.muted}>Поставщик</div>
                <strong>{selectedReturn.supplier_name || selectedReturn.supplier?.name || '-'}</strong>
              </div>
              <div>
                <div className={styles.muted}>Склад</div>
                <strong>{selectedReturn.warehouse_name || selectedReturn.warehouse?.name || '-'}</strong>
              </div>
              <div>
                <div className={styles.muted}>Сумма</div>
                <strong>{formatAmount(selectedReturn.total_amount)}</strong>
              </div>
              <div>
                <div className={styles.muted}>Подтвердил</div>
                <strong>{selectedReturn.confirmed_by_name || selectedReturn.confirmed_by?.full_name || '-'}</strong>
              </div>
            </div>

            {selectedReturn.confirmed_at && (
              <div>
                <div className={styles.muted}>Подтвержден</div>
                <strong>{new Date(selectedReturn.confirmed_at).toLocaleString('ru-RU')}</strong>
              </div>
            )}

            <table className={styles.drawerTable}>
              <thead>
                <tr>
                  <th>Товар</th>
                  <th>Кол-во</th>
                  <th>Цена</th>
                  <th>Причина</th>
                  <th>Сумма</th>
                </tr>
              </thead>
              <tbody>
                {getRows(selectedReturn.items).map((item) => (
                  <tr key={item.id}>
                    <td data-label="Товар">
                      <div>{item.product_name || item.product}</div>
                      <div className={styles.muted}>{item.sku || item.barcode || '-'}</div>
                    </td>
                    <td data-label="Количество">
                      {item.package_name && item.package_quantity
                        ? `${item.package_quantity} ${item.package_name} (${item.quantity} ${item.unit_display || item.unit || 'ед.'})`
                        : `${item.quantity} ${item.unit_display || item.unit || ''}`}
                    </td>
                    <td data-label="Цена">{formatAmount(item.price)}</td>
                    <td data-label="Причина">{item.reason || '-'}</td>
                    <td data-label="Сумма">{formatAmount(item.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {selectedReturn.note && (
              <div>
                <div className={styles.muted}>Комментарий</div>
                <div>{selectedReturn.note}</div>
              </div>
            )}

            <div className={styles.actions}>
              <Button
                variant="outline"
                disabled={selectedReturn.status !== 'draft'}
                onClick={() => {
                  openEditModal(selectedReturn);
                  setSelectedReturnId(null);
                }}
              >
                <Edit3 size={16} />
                Редактировать
              </Button>
              <Popconfirm
                title="Подтвердить возврат поставщику?"
                okText="Подтвердить"
                cancelText="Отмена"
                disabled={selectedReturn.status !== 'draft'}
                onConfirm={() => handleConfirm(selectedReturn.id)}
              >
                <Button disabled={selectedReturn.status !== 'draft'} loading={isConfirming}>
                  <CheckCircle2 size={16} />
                  Подтвердить
                </Button>
              </Popconfirm>
              <Popconfirm
                title="Отменить черновик возврата?"
                okText="Отменить"
                cancelText="Назад"
                disabled={selectedReturn.status !== 'draft'}
                onConfirm={() => handleCancel(selectedReturn.id)}
              >
                <Button
                  variant="outline"
                  danger
                  disabled={selectedReturn.status !== 'draft'}
                  loading={isCancelling}
                >
                  <ArrowLeftRight size={16} />
                  Отменить
                </Button>
              </Popconfirm>
            </div>
          </div>
        ) : null}
      </Drawer>
    </div>
  );
};

export default SupplierReturnListPage;
