import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Drawer, Grid, Input as AntInput, Modal, Pagination, Select, Spin, message } from 'antd';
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
const UNIT_MODE = 'unit';
const PACKAGE_MODE = 'package';

const newReturnItem = () => ({
  id: Date.now() + Math.random(),
  product: undefined,
  mode: UNIT_MODE,
  quantity: '1.00',
  package: undefined,
  package_name: '',
  package_quantity: '1.00',
  package_units_count: '0',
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
const normalizeStatus = (status) => String(status || '').trim().toLowerCase();
const isDraftReturn = (saleReturn) => normalizeStatus(saleReturn?.status) === 'draft';
const buildSaleItemOption = (saleItem) => {
  const productId = getEntityId(saleItem.product);
  const productName = saleItem.product_name || saleItem.product?.name || `Товар #${productId}`;
  const sku = saleItem.sku || saleItem.product_sku || saleItem.product?.sku || '';
  const barcode = saleItem.barcode || saleItem.product_barcode || saleItem.product?.barcode || '';
  const quantity = saleItem.quantity || '';

  return {
    value: productId,
    label: `${productName} - продано ${quantity}`,
    searchText: `${productName} ${sku} ${barcode} ${quantity}`.toLowerCase(),
  };
};
const filterSaleItemOption = (input, option) =>
  option?.searchText?.includes(input.trim().toLowerCase());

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
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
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

  const { data: returnsData, isLoading, error, refetch: refetchReturns } = useGetSaleReturnsQuery(queryParams, {
    skip: isAgent,
  });
  const {
    data: myReturnsData,
    isLoading: isLoadingMyReturns,
    error: myReturnsError,
    refetch: refetchMyReturns,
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
  const canEditModal = !editingReturn || isDraftReturn(editingReturn);
  const refreshReturns = () => (isAgent ? refetchMyReturns() : refetchReturns());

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
            mode: item.package_id || item.package ? PACKAGE_MODE : UNIT_MODE,
            quantity: String(item.quantity ?? '1.00'),
            package: item.package_id || getEntityId(item.package),
            package_name: item.package_name || '',
            package_quantity: String(item.package_quantity ?? '1.00'),
            package_units_count: String(item.package_units_count ?? '0'),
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

  const getItemBaseQuantity = (item) =>
    item.mode === PACKAGE_MODE
      ? Number(item.package_quantity || 0) * Number(item.package_units_count || 0)
      : Number(item.quantity || 0);
  const calculateItemTotal = (item) => getItemBaseQuantity(item) * Number(item.price || 0);
  const calculateTotal = () => items.reduce((sum, item) => sum + calculateItemTotal(item), 0);

  const buildPayload = () => ({
    date: formData.date,
    sale: formData.sale,
    resolution: formData.resolution,
    note: formData.note || '',
    ...(formData.resolution === 'return_to_supplier' ? { supplier: formData.supplier } : {}),
    items: items.map((item) =>
      item.mode === PACKAGE_MODE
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
    if (!formData.date || !formData.sale || !formData.resolution) {
      message.error('Заполните дату, продажу и вариант возврата');
      return false;
    }

    if (formData.resolution === 'return_to_supplier' && !formData.supplier) {
      message.error('Для возврата поставщику выберите поставщика');
      return false;
    }

    const hasInvalidItem = items.some(
      (item) =>
        !item.product ||
        Number(item.price) < 0 ||
        (item.mode === PACKAGE_MODE
          ? !item.package || Number(item.package_quantity) <= 0
          : Number(item.quantity) <= 0)
    );

    if (hasInvalidItem) {
      message.error('В каждой позиции выберите товар, количество и цену');
      return false;
    }

    return true;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      await (editingReturn
        ? updateSaleReturn({ id: editingReturn.id, ...buildPayload() }).unwrap()
        : createSaleReturn(buildPayload()).unwrap());

      if (editingReturn) {
        message.success('Возврат обновлен');
      } else {
        message.success('Возврат создан как черновик');
      }

      await refreshReturns();
      closeModal();
    } catch (submitError) {
      console.error('Save sale return error:', submitError);
      showApiErrors(submitError, 'Ошибка при сохранении возврата');
    }
  };

  const handleConfirm = async (id) => {
    try {
      await confirmSaleReturn(id).unwrap();
      await refreshReturns();
      message.success('Возврат подтвержден');
    } catch (confirmError) {
      console.error('Confirm sale return error:', confirmError);
      showApiErrors(confirmError, 'Ошибка при подтверждении возврата');
    }
  };

  const handleCancel = async (id) => {
    try {
      await cancelSaleReturn(id).unwrap();
      await refreshReturns();
      if (selectedReturnId === id) {
        setSelectedReturnId(null);
      }
      message.success('Возврат отменен');
    } catch (cancelError) {
      console.error('Cancel sale return error:', cancelError);
      showApiErrors(cancelError, 'Ошибка при отмене возврата');
    }
  };

  const requestConfirm = (saleReturn) => {
    Modal.confirm({
      title: `Подтвердить возврат ${saleReturn.number}?`,
      content: 'После подтверждения возврат будет проведен по складу и его нельзя будет редактировать как черновик.',
      okText: 'Подтвердить',
      cancelText: 'Отмена',
      onOk: () => handleConfirm(saleReturn.id),
    });
  };

  const requestCancel = (saleReturn) => {
    Modal.confirm({
      title: `Отменить возврат ${saleReturn.number}?`,
      content: 'Отменить можно только черновик. После отмены документ перестанет участвовать в расчетах.',
      okText: 'Отменить возврат',
      okButtonProps: { danger: true },
      cancelText: 'Назад',
      onOk: () => handleCancel(saleReturn.id),
    });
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
                    <td data-label="Номер" className={styles.number}>{saleReturn.number}</td>
                    <td data-label="Дата">{formatDate(saleReturn.date)}</td>
                    <td data-label="Продажа">
                      <div>{saleReturn.sale_number || saleReturn.sale || '-'}</div>
                      <div className={styles.muted}>{saleReturn.warehouse_name || '-'}</div>
                    </td>
                    <td data-label="Клиент">{saleReturn.customer_name || '-'}</td>
                    <td data-label="Решение">
                      <span className={styles.resolutionBadge}>
                        {saleReturn.resolution_display ||
                          resolutionOptions.find((item) => item.value === saleReturn.resolution)?.label ||
                          saleReturn.resolution}
                      </span>
                    </td>
                    <td data-label="Сумма">{formatAmount(saleReturn.total_amount)}</td>
                    <td data-label="Статус">
                      <span className={`${styles.statusBadge} ${getStatusClass(saleReturn.status)}`}>
                        {getStatusLabel(saleReturn.status, saleReturn.status_display)}
                      </span>
                    </td>
                    <td data-label="Действия">
                      <div className={styles.actions}>
                        <Button variant="ghost" size="icon" onClick={() => setSelectedReturnId(saleReturn.id)}>
                          <Eye size={18} />
                        </Button>
                        {isDraftReturn(saleReturn) && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditModal(saleReturn)}
                            >
                              <Edit3 size={18} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              loading={isConfirming}
                              onClick={() => requestConfirm(saleReturn)}
                            >
                              <CheckCircle2 size={18} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              danger
                              loading={isCancelling}
                              onClick={() => requestCancel(saleReturn)}
                            >
                              <XCircle size={18} />
                            </Button>
                          </>
                        )}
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
        width={isMobile ? '100%' : 1000}
        style={isMobile ? { top: 12, paddingBottom: 12 } : undefined}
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
                    <th style={{ width: '170px' }}>Режим</th>
                    <th style={{ width: '150px' }}>Количество</th>
                    <th style={{ width: '140px' }}>Цена</th>
                    <th>Причина</th>
                    <th style={{ width: '140px' }}>Сумма</th>
                    <th style={{ width: '52px' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const sourceItem = saleItems.find(
                      (current) => String(getEntityId(current.product)) === String(item.product)
                    );
                    const packageId = sourceItem?.package_id || getEntityId(sourceItem?.package);
                    const packageName = sourceItem?.package_name || '';
                    const unitLabel = sourceItem?.unit_display || sourceItem?.unit || 'ед.';
                    const baseQuantity = getItemBaseQuantity(item);

                    return (
                    <tr key={item.id}>
                      <td data-label="Товар">
                        <Select
                          placeholder={formData.sale ? 'Выберите товар' : 'Сначала выберите продажу'}
                          value={item.product}
                          loading={isFetchingSale}
                          disabled={!canEditModal || isSubmitting || !formData.sale}
                          style={{ width: '100%' }}
                          showSearch
                          optionFilterProp="label"
                          filterOption={filterSaleItemOption}
                          onChange={(value) => {
                            const saleItem = saleItems.find(
                              (current) => String(getEntityId(current.product)) === String(value)
                            );
                            setItems((prev) =>
                              prev.map((current) =>
                                current.id === item.id
                                  ? {
                                      ...current,
                                      product: value,
                                      mode: UNIT_MODE,
                                      quantity: '1.00',
                                      package: saleItem?.package_id || getEntityId(saleItem?.package),
                                      package_name: saleItem?.package_name || '',
                                      package_quantity: '1.00',
                                      package_units_count: String(saleItem?.package_units_count || 0),
                                      price: toMoney(
                                        saleItem?.price ?? saleItem?.selling_price ?? current.price
                                      ),
                                    }
                                  : current
                              )
                            );
                          }}
                          options={saleItems.map(buildSaleItemOption)}
                        />
                      </td>
                      <td data-label="Режим">
                        <Select
                          value={item.mode}
                          disabled={!canEditModal || isSubmitting || !item.product}
                          onChange={(value) => {
                            if (value === PACKAGE_MODE && !packageId) {
                              message.warning('Эта позиция была продана без упаковки');
                              return;
                            }
                            handleItemChange(item.id, 'mode', value);
                          }}
                          options={[
                            { value: UNIT_MODE, label: 'Поштучно' },
                            {
                              value: PACKAGE_MODE,
                              label: packageName ? `Упаковкой: ${packageName}` : 'Упаковкой',
                              disabled: !packageId,
                            },
                          ]}
                        />
                      </td>
                      <td data-label="Количество">
                        <div>
                          <Input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={item.mode === PACKAGE_MODE ? item.package_quantity : item.quantity}
                            disabled={!canEditModal || isSubmitting}
                            onChange={(event) =>
                              handleItemChange(
                                item.id,
                                item.mode === PACKAGE_MODE ? 'package_quantity' : 'quantity',
                                event.target.value
                              )
                            }
                          />
                          {item.mode === PACKAGE_MODE && (
                            <div className={styles.muted}>
                              На склад: {baseQuantity.toLocaleString('ru-RU')} {unitLabel}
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
              {editingReturn ? 'Сохранить изменения' : 'Создать черновик'}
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
        width={isMobile ? '100%' : 720}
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
                    <td data-label="Товар">{item.product_name || item.product}</td>
                    <td data-label="Количество">
                      {item.package_name && item.package_quantity
                        ? `${item.package_quantity} ${item.package_name} (${item.quantity} ${item.unit_display || item.unit || 'ед.'})`
                        : item.quantity}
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
                <div className={styles.muted}>Примечание</div>
                <div>{selectedReturn.note}</div>
              </div>
            )}

            {!isDraftReturn(selectedReturn) && (
              <div className={styles.muted}>
                Этот возврат уже подтвержден или отменен. Доступен только просмотр.
              </div>
            )}

            <div className={styles.actions}>
              {isDraftReturn(selectedReturn) && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => {
                      openEditModal(selectedReturn);
                      setSelectedReturnId(null);
                    }}
                  >
                    <Edit3 size={16} />
                    Редактировать
                  </Button>
                  <Button
                    loading={isConfirming}
                    onClick={() => requestConfirm(selectedReturn)}
                  >
                    <CheckCircle2 size={16} />
                    Подтвердить
                  </Button>
                  <Button
                    variant="outline"
                    danger
                    loading={isCancelling}
                    onClick={() => requestCancel(selectedReturn)}
                  >
                    <ArrowLeftRight size={16} />
                    Отменить
                  </Button>
                </>
              )}
            </div>
          </div>
        ) : null}
      </Drawer>
    </div>
  );
};

export default SaleReturnListPage;
