import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Drawer, Input as AntInput, Modal, Pagination, Popconfirm, Select, Spin, message } from 'antd';
import { ArrowLeftRight, Edit3, Eye, Plus, RotateCcw, Trash2, CheckCircle2, XCircle } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui';
import { useGetSalesQuery, useGetSaleByIdQuery } from '@/api/saleApi';
import { useGetSuppliersQuery } from '@/api/supplierApi';
import { useGetMyReturnsQuery, useGetMySalesQuery } from '@/api/userApi';
import { selectCurrentUser } from '@/store/slices/authSlice';
import {
  useCancelSaleReturnMutation,
  useConfirmSaleReturnMutation,
  useCreateSaleReturnMutation,
  useGetSaleReturnByIdQuery,
  useGetSaleReturnsQuery,
  useUpdateSaleReturnMutation,
} from '@/api/saleReturnApi';
import { getRows, getTotal } from '@/utils/apiList';
import styles from './SaleReturnListPage.module.scss';

const { Search } = AntInput;

const today = () => new Date().toISOString().split('T')[0];
const toMoney = (value) => Number(value || 0).toFixed(2);
const getEntityId = (value) => value?.id || value || undefined;

const newReturnItem = () => ({
  id: Date.now() + Math.random(),
  product: undefined,
  quantity: '1.00',
  price: '0.00',
  reason: '',
});

const resolutionOptions = [
  { value: 'return_to_customer', label: 'Вернуть клиенту' },
  { value: 'restock', label: 'Добавить на склад' },
  { value: 'return_to_supplier', label: 'Вернуть поставщику' },
];

const allowedSaleStatuses = ['confirmed', 'shipped', 'completed'];

const getStatusLabel = (status, statusDisplay) =>
  statusDisplay ||
  {
    draft: 'Черновик',
    confirmed: 'Подтвержден',
    cancelled: 'Отменен',
  }[status] ||
  status;

const getStatusClass = (status) =>
  ({
    draft: styles.statusDraft,
    confirmed: styles.statusConfirmed,
    cancelled: styles.statusCancelled,
  }[status] || styles.statusDraft);

const formatDate = (date) => (date ? new Date(date).toLocaleDateString('ru-RU') : '-');
const formatAmount = (value) => `${Number(value || 0).toLocaleString('ru-RU')} KGS`;

const showApiErrors = (error, fallback) => {
  if (error?.data) {
    Object.entries(error.data).forEach(([field, errors]) => {
      message.error(`${field}: ${Array.isArray(errors) ? errors[0] : errors}`);
    });
    return;
  }

  message.error(fallback);
};

const SaleReturnListPage = () => {
  const [filters, setFilters] = useState({
    search: '',
    status: undefined,
    resolution: undefined,
    ordering: '-date',
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReturn, setEditingReturn] = useState(null);
  const [selectedReturnId, setSelectedReturnId] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [formData, setFormData] = useState({
    date: today(),
    sale: undefined,
    supplier: undefined,
    resolution: 'restock',
    note: '',
  });
  const [items, setItems] = useState([newReturnItem()]);
  const currentUser = useSelector(selectCurrentUser);
  const isAgent = currentUser?.role === 'agent';

  const queryParams = useMemo(
    () =>
      Object.fromEntries(
        Object.entries({ ...filters, page, page_size: pageSize }).filter(
          ([, value]) => value !== undefined && value !== ''
        )
      ),
    [filters, page, pageSize]
  );

  const { data: returnsData, isLoading, error } = useGetSaleReturnsQuery(queryParams, {
    skip: isAgent,
  });
  const {
    data: myReturnsData,
    isLoading: isLoadingMyReturns,
    error: myReturnsError,
  } = useGetMyReturnsQuery(queryParams, { skip: !isAgent });
  const { data: salesData, isLoading: isLoadingSales } = useGetSalesQuery(
    { page_size: 100 },
    { skip: isAgent }
  );
  const { data: mySalesData, isLoading: isLoadingMySales } = useGetMySalesQuery({ page_size: 200 }, {
    skip: !isAgent,
  });
  const { data: saleData, isFetching: isFetchingSale } = useGetSaleByIdQuery(formData.sale, {
    skip: !formData.sale,
  });
  const { data: suppliersData, isLoading: isLoadingSuppliers } = useGetSuppliersQuery({ page_size: 100 });
  const { data: selectedReturnData, isFetching: isFetchingReturn } = useGetSaleReturnByIdQuery(selectedReturnId, {
    skip: !selectedReturnId,
  });

  const [createSaleReturn, { isLoading: isCreating }] = useCreateSaleReturnMutation();
  const [updateSaleReturn, { isLoading: isUpdating }] = useUpdateSaleReturnMutation();
  const [confirmSaleReturn, { isLoading: isConfirming }] = useConfirmSaleReturnMutation();
  const [cancelSaleReturn, { isLoading: isCancelling }] = useCancelSaleReturnMutation();

  const returnsResponse = isAgent ? myReturnsData : returnsData;
  const returns = getRows(returnsResponse);
  const totalReturns = getTotal(returnsResponse);
  const sales = getRows(isAgent ? mySalesData : salesData).filter((sale) =>
    allowedSaleStatuses.includes(sale.status)
  );
  const suppliers = getRows(suppliersData);
  const saleItems = getRows(saleData?.items);
  const isSubmitting = isCreating || isUpdating;
  const canEditModal = !editingReturn || editingReturn.status === 'draft';

  useEffect(() => {
    if (error || myReturnsError) {
      message.error('Ошибка при загрузке возвратов');
    }
  }, [error, myReturnsError]);

  const resetForm = () => {
    setEditingReturn(null);
    setFormData({
      date: today(),
      sale: undefined,
      supplier: undefined,
      resolution: 'restock',
      note: '',
    });
    setItems([newReturnItem()]);
  };

  const openCreateModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const openEditModal = (saleReturn) => {
    setEditingReturn(saleReturn);
    setFormData({
      date: saleReturn.date || today(),
      sale: getEntityId(saleReturn.sale),
      supplier: getEntityId(saleReturn.supplier),
      resolution: saleReturn.resolution || 'restock',
      note: saleReturn.note || '',
    });
    setItems(
      getRows(saleReturn.items).length
        ? getRows(saleReturn.items).map((item) => ({
            id: item.id || Date.now() + Math.random(),
            product: getEntityId(item.product),
            quantity: String(item.quantity ?? '1.00'),
            price: toMoney(item.price),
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
    setFormData((prev) => ({
      ...prev,
      [field]: value,
      ...(field === 'sale' ? { supplier: prev.supplier } : {}),
    }));

    if (field === 'sale') {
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

  const calculateItemTotal = (item) => Number(item.quantity || 0) * Number(item.price || 0);
  const calculateTotal = () => items.reduce((sum, item) => sum + calculateItemTotal(item), 0);

  const buildPayload = () => ({
    date: formData.date,
    sale: formData.sale,
    resolution: formData.resolution,
    note: formData.note || '',
    ...(formData.resolution === 'return_to_supplier' ? { supplier: formData.supplier } : {}),
    items: items.map((item) => ({
      product: item.product,
      quantity: toMoney(item.quantity),
      price: toMoney(item.price),
      reason: item.reason || '',
    })),
  });

  const validateForm = () => {
    if (!formData.date || !formData.sale || !formData.resolution) {
      message.error('Заполните дату, продажу и вариант возврата');
      return false;
    }

    if (formData.resolution === 'return_to_supplier' && !formData.supplier) {
      message.error('Для возврата поставщику выберите поставщика');
      return false;
    }

    const hasInvalidItem = items.some(
      (item) => !item.product || Number(item.quantity) <= 0 || Number(item.price) < 0
    );

    if (hasInvalidItem) {
      message.error('В каждой позиции выберите товар, количество и цену');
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
        ? await updateSaleReturn({ id: editingReturn.id, ...buildPayload() }).unwrap()
        : await createSaleReturn(buildPayload()).unwrap();

      if (shouldConfirm) {
        await confirmSaleReturn(savedReturn.id).unwrap();
        message.success('Возврат создан и подтвержден');
      } else {
        message.success(editingReturn ? 'Возврат обновлен' : 'Возврат создан');
      }

      closeModal();
    } catch (submitError) {
      console.error('Save sale return error:', submitError);
      showApiErrors(submitError, 'Ошибка при сохранении возврата');
    }
  };

  const handleConfirm = async (id) => {
    try {
      await confirmSaleReturn(id).unwrap();
      message.success('Возврат подтвержден');
    } catch (confirmError) {
      console.error('Confirm sale return error:', confirmError);
      showApiErrors(confirmError, 'Ошибка при подтверждении возврата');
    }
  };

  const handleCancel = async (id) => {
    try {
      await cancelSaleReturn(id).unwrap();
      message.success('Возврат отменен');
    } catch (cancelError) {
      console.error('Cancel sale return error:', cancelError);
      showApiErrors(cancelError, 'Ошибка при отмене возврата');
    }
  };

  const selectedReturn = selectedReturnData || returns.find((item) => item.id === selectedReturnId);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <RotateCcw className={styles.icon} />
          <h1 className={styles.title}>{isAgent ? 'Мои возвраты' : 'Возвраты от клиентов'}</h1>
        </div>
        <Button onClick={openCreateModal}>
          <Plus size={20} />
          Создать возврат
        </Button>
      </div>

      {!isAgent && (
        <Card>
          <div className={styles.filters}>
            <Search
              placeholder="Номер возврата, продажа или клиент"
              allowClear
              value={filters.search}
              onChange={(event) => {
                setPage(1);
                setFilters((prev) => ({ ...prev, search: event.target.value }));
              }}
              onSearch={(value) => {
                setPage(1);
                setFilters((prev) => ({ ...prev, search: value }));
              }}
            />
            <Select
              placeholder="Статус"
              allowClear
              value={filters.status}
              onChange={(value) => {
                setPage(1);
                setFilters((prev) => ({ ...prev, status: value }));
              }}
              options={[
                { value: 'draft', label: 'Черновик' },
                { value: 'confirmed', label: 'Подтвержден' },
                { value: 'cancelled', label: 'Отменен' },
              ]}
            />
            <Select
              placeholder="Вариант возврата"
              allowClear
              value={filters.resolution}
              onChange={(value) => {
                setPage(1);
                setFilters((prev) => ({ ...prev, resolution: value }));
              }}
              options={resolutionOptions}
            />
            <Select
              placeholder="Сортировка"
              value={filters.ordering}
              onChange={(value) => {
                setPage(1);
                setFilters((prev) => ({ ...prev, ordering: value }));
              }}
              options={[
                { value: '-date', label: 'Сначала новые' },
                { value: 'created_at', label: 'По созданию' },
                { value: '-total_amount', label: 'По сумме' },
              ]}
            />
          </div>
        </Card>
      )}

      <Card>
        {isLoading || isLoadingMyReturns ? (
          <div style={{ textAlign: 'center', padding: '50px' }}>
            <Spin size="large" />
          </div>
        ) : returns.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '50px', color: '#999' }}>
            Возвратов пока нет
          </div>
        ) : (
          <>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
              <thead>
                <tr>
                  <th>Номер</th>
                  <th>Дата</th>
                  <th>Продажа</th>
                  <th>Клиент</th>
                  <th>Решение</th>
                  <th>Сумма</th>
                  <th>Статус</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {returns.map((saleReturn) => (
                  <tr key={saleReturn.id}>
                    <td className={styles.number}>{saleReturn.number}</td>
                    <td>{formatDate(saleReturn.date)}</td>
                    <td>
                      <div>{saleReturn.sale_number || saleReturn.sale || '-'}</div>
                      <div className={styles.muted}>{saleReturn.warehouse_name || '-'}</div>
                    </td>
                    <td>{saleReturn.customer_name || '-'}</td>
                    <td>
                      <span className={styles.resolutionBadge}>
                        {saleReturn.resolution_display ||
                          resolutionOptions.find((item) => item.value === saleReturn.resolution)?.label ||
                          saleReturn.resolution}
                      </span>
                    </td>
                    <td>{formatAmount(saleReturn.total_amount)}</td>
                    <td>
                      <span className={`${styles.statusBadge} ${getStatusClass(saleReturn.status)}`}>
                        {getStatusLabel(saleReturn.status, saleReturn.status_display)}
                      </span>
                    </td>
                    <td>
                      <div className={styles.actions}>
                        <Button variant="ghost" size="icon" onClick={() => setSelectedReturnId(saleReturn.id)}>
                          <Eye size={18} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={saleReturn.status !== 'draft'}
                          onClick={() => openEditModal(saleReturn)}
                        >
                          <Edit3 size={18} />
                        </Button>
                        <Popconfirm
                          title="Подтвердить возврат?"
                          okText="Подтвердить"
                          cancelText="Отмена"
                          disabled={saleReturn.status !== 'draft'}
                          onConfirm={() => handleConfirm(saleReturn.id)}
                        >
                          <Button
                            variant="ghost"
                            size="icon"
                            loading={isConfirming}
                            disabled={saleReturn.status !== 'draft'}
                          >
                            <CheckCircle2 size={18} />
                          </Button>
                        </Popconfirm>
                        <Popconfirm
                          title="Отменить возврат?"
                          okText="Отменить"
                          cancelText="Назад"
                          disabled={saleReturn.status !== 'draft'}
                          onConfirm={() => handleCancel(saleReturn.id)}
                        >
                          <Button
                            variant="ghost"
                            size="icon"
                            danger
                            loading={isCancelling}
                            disabled={saleReturn.status !== 'draft'}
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
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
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
        title={editingReturn ? `Возврат ${editingReturn.number}` : 'Новый возврат'}
        open={isModalOpen}
        onCancel={closeModal}
        footer={null}
        width={1000}
        destroyOnClose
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
                placeholder="Продажа"
                showSearch
                value={formData.sale}
                loading={isLoadingSales || isLoadingMySales}
                disabled={!canEditModal || isSubmitting || Boolean(editingReturn)}
                optionFilterProp="label"
                onChange={(value) => handleFormChange('sale', value)}
                options={sales.map((sale) => ({
                  value: sale.id,
                  label: `${sale.number || `#${sale.id}`} - ${sale.customer_name || sale.customer?.name || 'Клиент'}`,
                }))}
              />
              <Select
                placeholder="Вариант возврата"
                value={formData.resolution}
                disabled={!canEditModal || isSubmitting}
                onChange={(value) => handleFormChange('resolution', value)}
                options={resolutionOptions}
              />
              <Select
                placeholder="Поставщик"
                allowClear
                showSearch
                optionFilterProp="label"
                value={formData.supplier}
                loading={isLoadingSuppliers}
                disabled={!canEditModal || isSubmitting || formData.resolution !== 'return_to_supplier'}
                onChange={(value) => handleFormChange('supplier', value)}
                options={suppliers.map((supplier) => ({ value: supplier.id, label: supplier.name }))}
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
                disabled={!canEditModal || isSubmitting || !formData.sale}
              >
                <Plus size={16} />
                Добавить товар
              </Button>
            </div>

            <div className={styles.itemsTable}>
              <table>
                <thead>
                  <tr>
                    <th>Товар из продажи</th>
                    <th style={{ width: '130px' }}>Количество</th>
                    <th style={{ width: '140px' }}>Цена</th>
                    <th>Причина</th>
                    <th style={{ width: '140px' }}>Сумма</th>
                    <th style={{ width: '52px' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <Select
                          placeholder={formData.sale ? 'Выберите товар' : 'Сначала выберите продажу'}
                          value={item.product}
                          loading={isFetchingSale}
                          disabled={!canEditModal || isSubmitting || !formData.sale}
                          style={{ width: '100%' }}
                          optionFilterProp="label"
                          showSearch
                          onChange={(value) => {
                            const saleItem = saleItems.find((current) => getEntityId(current.product) === value);
                            handleItemChange(item.id, 'product', value);
                            handleItemChange(item.id, 'price', toMoney(saleItem?.price ?? saleItem?.selling_price ?? item.price));
                          }}
                          options={saleItems.map((saleItem) => ({
                            value: getEntityId(saleItem.product),
                            label: `${saleItem.product_name || saleItem.product?.name || `Товар #${getEntityId(saleItem.product)}`} - продано ${saleItem.quantity}`,
                          }))}
                        />
                      </td>
                      <td>
                        <Input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={item.quantity}
                          disabled={!canEditModal || isSubmitting}
                          onChange={(event) => handleItemChange(item.id, 'quantity', event.target.value)}
                        />
                      </td>
                      <td>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.price}
                          disabled={!canEditModal || isSubmitting}
                          onChange={(event) => handleItemChange(item.id, 'price', event.target.value)}
                        />
                      </td>
                      <td>
                        <Input
                          value={item.reason}
                          placeholder="Например: брак"
                          disabled={!canEditModal || isSubmitting}
                          onChange={(event) => handleItemChange(item.id, 'reason', event.target.value)}
                        />
                      </td>
                      <td className={styles.itemTotal}>{formatAmount(calculateItemTotal(item))}</td>
                      <td>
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
                  ))}
                </tbody>
              </table>
            </div>

            <div className={styles.totalSection}>
              <span>Итого:</span>
              <span className={styles.totalValue}>{formatAmount(calculateTotal())}</span>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Примечание</h3>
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
        title="Возврат"
        open={Boolean(selectedReturnId)}
        onClose={() => setSelectedReturnId(null)}
        width={720}
      >
        {isFetchingReturn && !selectedReturn ? (
          <div style={{ textAlign: 'center', padding: '50px' }}>
            <Spin size="large" />
          </div>
        ) : selectedReturn ? (
          <div className={styles.form}>
            <div className={styles.drawerHeader}>
              <div>
                <div className={styles.number}>{selectedReturn.number}</div>
                <div className={styles.muted}>
                  Продажа {selectedReturn.sale_number || selectedReturn.sale || '-'} от {formatDate(selectedReturn.date)}
                </div>
              </div>
              <span className={`${styles.statusBadge} ${getStatusClass(selectedReturn.status)}`}>
                {getStatusLabel(selectedReturn.status, selectedReturn.status_display)}
              </span>
            </div>

            <div className={styles.formGrid}>
              <div>
                <div className={styles.muted}>Клиент</div>
                <strong>{selectedReturn.customer_name || '-'}</strong>
              </div>
              <div>
                <div className={styles.muted}>Склад</div>
                <strong>{selectedReturn.warehouse_name || '-'}</strong>
              </div>
              <div>
                <div className={styles.muted}>Решение</div>
                <strong>{selectedReturn.resolution_display || selectedReturn.resolution}</strong>
              </div>
              <div>
                <div className={styles.muted}>Сумма</div>
                <strong>{formatAmount(selectedReturn.total_amount)}</strong>
              </div>
            </div>

            {selectedReturn.supplier_name && (
              <div>
                <div className={styles.muted}>Поставщик</div>
                <strong>{selectedReturn.supplier_name}</strong>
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
                    <td>{item.product_name || item.product}</td>
                    <td>{item.quantity}</td>
                    <td>{formatAmount(item.price)}</td>
                    <td>{item.reason || '-'}</td>
                    <td>{formatAmount(item.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {selectedReturn.note && (
              <div>
                <div className={styles.muted}>Примечание</div>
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
                title="Подтвердить возврат?"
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
                title="Отменить возврат?"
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

export default SaleReturnListPage;
