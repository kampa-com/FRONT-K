import { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Input as AntInput, Modal, Pagination, Select, Spin, message } from 'antd';
import {
  Ban,
  CheckCircle2,
  ChevronDown,
  Eye,
  MoreHorizontal,
  PackageCheck,
  Pencil,
  Plus,
  Printer,
  Search as SearchIcon,
  ShoppingCart,
  Trash2,
  Truck,
  WalletCards,
  XCircle,
} from 'lucide-react';
import { Button, Card, DropdownMenu } from '@/components/ui';
import {
  useCancelSaleMutation,
  useConfirmSaleMutation,
  useDeleteSaleMutation,
  useGetSalesQuery,
  useLazyGetSaleInvoiceQuery,
  useUnloadSaleMutation,
  useUpdateSaleDeliveryStatusMutation,
} from '@/api/saleApi';
import { selectCurrentUser } from '@/store/slices/authSlice';
import { openInvoicePrintWindow, printInvoice } from '@/utils/invoicePrint';
import { getRows, getTotal } from '@/utils/apiList';
import { PRICE_TYPE_LABELS } from '@/utils/pricing';
import {
  SALE_STATUS_OPTIONS,
  getApiErrorMessage,
  getAvailableSaleActions,
  getDeliveryResponsibleLabel,
  getDeliveryStatusLabel,
  getSaleStatusLabel,
  getSaleStatusTone,
  showApiErrors,
} from './saleWorkflow';
import SaleItemsPreview from './SaleItemsPreview';
import MarkSalePaidModal from './MarkSalePaidModal';
import styles from './SaleListPage.module.scss';

const SaleListPage = () => {
  const navigate = useNavigate();
  const currentUser = useSelector(selectCurrentUser);
  const [printingInvoiceId, setPrintingInvoiceId] = useState(null);
  const [onCreditFilter, setOnCreditFilter] = useState(undefined);
  const [statusFilter, setStatusFilter] = useState(undefined);
  const [saleTypeFilter] = useState(undefined);
  // Объединённое поле поиска: ищет по номеру, клиенту, товару и агенту
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [deliveryAction, setDeliveryAction] = useState(null);
  const [deliveryNote, setDeliveryNote] = useState('');
  const [selectedSale, setSelectedSale] = useState(null);
  const [paymentSale, setPaymentSale] = useState(null);
  const canAccessSalesList = ['super_admin', 'company_admin', 'manager', 'agent', 'cashier'].includes(
    currentUser?.role
  );

  const params = useMemo(() => {
    const next = {};

    if (onCreditFilter !== undefined) {
      next.on_credit = onCreditFilter;
    }

    if (statusFilter) {
      next.status = statusFilter;
    }

    if (saleTypeFilter) {
      next.sale_type = saleTypeFilter;
    }

    // Единое поле поиска — бэкенд сам определяет, что ищется
    if (searchQuery.trim()) {
      next.search = searchQuery.trim();
    }

    if (dateFilter) {
      next.date = dateFilter;
    }

    next.page = page;
    next.page_size = pageSize;

    return next;
  }, [
    searchQuery,
    dateFilter,
    onCreditFilter,
    page,
    pageSize,
    saleTypeFilter,
    statusFilter,
  ]);

  const { data, isLoading, error, refetch } = useGetSalesQuery(params, {
    skip: !canAccessSalesList,
    refetchOnFocus: true,
    refetchOnReconnect: true,
    refetchOnMountOrArgChange: true,
  });
  const [deleteSale] = useDeleteSaleMutation();
  const [cancelSale, { isLoading: isCancellingSale }] = useCancelSaleMutation();
  const [confirmSale, { isLoading: isConfirmingSale }] = useConfirmSaleMutation();
  const [unloadSale, { isLoading: isUnloadingSale }] = useUnloadSaleMutation();
  const [updateSaleDeliveryStatus, { isLoading: isUpdatingDelivery }] = useUpdateSaleDeliveryStatusMutation();
  const [getSaleInvoice, { isFetching: isInvoiceLoading }] = useLazyGetSaleInvoiceQuery();

  const sales = getRows(data);
  const totalSales = getTotal(data);
  const canCreateSaleRequest = ['super_admin', 'company_admin', 'manager', 'agent', 'cashier'].includes(
    currentUser?.role
  );

  const handleDelete = (sale) => {
    Modal.confirm({
      title: `Удалить продажу ${sale.number || `#${sale.id}`}?`,
      content:
        'Если товар уже был списан, сервер автоматически вернет его на склад. Это действие нельзя отменить.',
      okText: 'Удалить',
      okButtonProps: { danger: true },
      cancelText: 'Отмена',
      onOk: async () => {
        try {
          await deleteSale(sale.id).unwrap();
          message.success('Продажа удалена');
        } catch (err) {
          console.error('Delete sale error:', err);
          message.error(getApiErrorMessage(err, 'Ошибка при удалении продажи'));
          throw err;
        }
      },
    });
  };

  const handlePrintInvoice = async (id) => {
    setPrintingInvoiceId(id);
    let printWindow;

    try {
      printWindow = openInvoicePrintWindow();
      const invoice = await getSaleInvoice(id).unwrap();
      printInvoice({ ...invoice, __documentType: 'sale' }, printWindow);
    } catch (err) {
      printWindow?.close();
      console.error('Print sale invoice error:', err);
      message.error('Не удалось сформировать накладную');
    } finally {
      setPrintingInvoiceId(null);
    }
  };

  const handleConfirmSale = async (sale) => {
    try {
      const response = await confirmSale(sale.id).unwrap();
      await refetch();
      message.success(
        response?.submitted_to_admin_at
          ? 'Черновик отправлен админу'
          : 'Продажа подтверждена и отправлена на склад'
      );
    } catch (err) {
      console.error('Confirm sale error:', err);
      showApiErrors(err, message, 'Не удалось подтвердить продажу');
    }
  };

  const handleCancelSale = (sale) => {
    Modal.confirm({
      title: `Отменить продажу ${sale.number}?`,
      content:
        'Продажа будет полностью отменена: товары вернутся на склад, связанные платежи и расходы удалятся, а долг и оплаченная сумма пересчитаются автоматически.',
      okText: 'Отменить продажу',
      okType: 'danger',
      cancelText: 'Назад',
      onOk: async () => {
        try {
          await cancelSale(sale.id).unwrap();
          await refetch();
          message.success('Продажа полностью отменена');
        } catch (err) {
          console.error('Cancel sale error:', err);
          showApiErrors(err, message, 'Не удалось отменить продажу');
          throw err;
        }
      },
    });
  };

  const handleUnloadSale = async (sale) => {
    try {
      await unloadSale({ id: sale.id }).unwrap();
      message.success('Продажа выгружена со склада');
    } catch (err) {
      console.error('Unload sale error:', err);
      message.error(getApiErrorMessage(err, 'Не удалось выгрузить продажу'));
    }
  };

  const handleDeliveryUpdate = async () => {
    if (!deliveryAction?.sale || !deliveryAction?.status) {
      return;
    }

    try {
      await updateSaleDeliveryStatus({
        id: deliveryAction.sale.id,
        delivery_status: deliveryAction.status,
        note: deliveryNote,
      }).unwrap();
      message.success(
        deliveryAction.status === 'delivered' ? 'Доставка отмечена' : 'Недоставка отмечена'
      );
      setDeliveryAction(null);
      setDeliveryNote('');
    } catch (err) {
      console.error('Update delivery status error:', err);
      showApiErrors(err, message, 'Не удалось обновить статус доставки');
    }
  };


  if (!canAccessSalesList) {
    return (
      <div className={styles.container}>
        <Card>
          <div style={{ textAlign: 'center', padding: 'var(--space-state)', color: 'var(--text-muted)' }}>
            Общий список продаж недоступен для вашей роли. Используйте кабинет доставок или главную страницу.
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <ShoppingCart className={styles.icon} />
          <h1 className={styles.title}>Продажи</h1>
        </div>
        <div className={styles.headerActions}>
          {canCreateSaleRequest && (
            <Button onClick={() => navigate('/sales/create')}>
              <Plus size={18} />
              {currentUser?.role === 'agent' ? 'Заявка на продажу' : 'Создать продажу'}
            </Button>
          )}
        </div>
      </div>

      <Card className={styles.saleListCard}>
        <div className={styles.filterBar}>
          <AntInput
            placeholder="Поиск по номеру, клиенту, товару или агенту"
            value={searchQuery}
            onChange={(event) => {
              setPage(1);
              setSearchQuery(event.target.value);
            }}
            allowClear
            className={styles.searchInput}
            suffix={<SearchIcon size={16} />}
          />
          <AntInput
            type="date"
            value={dateFilter}
            style={{ maxWidth: 160 }}
            onChange={(event) => {
              setPage(1);
              setDateFilter(event.target.value);
            }}
          />
          <Select
            placeholder="Статус"
            value={statusFilter}
            onChange={(value) => {
              setPage(1);
              setStatusFilter(value);
            }}
            allowClear
            options={SALE_STATUS_OPTIONS}
            style={{ minWidth: 130 }}
          />
          <Select
            placeholder="В долг"
            value={onCreditFilter}
            onChange={(value) => {
              setPage(1);
              setOnCreditFilter(value);
            }}
            allowClear
            options={[
              { value: true, label: 'В долг' },
              { value: false, label: 'Не в долг' },
            ]}
            style={{ minWidth: 130 }}
          />
        </div>
        {isLoading ? (
          <div style={{ textAlign: 'center', padding: 'var(--space-state)' }}>
            <Spin size="large" />
          </div>
        ) : error ? (
          <div style={{ textAlign: 'center', padding: 'var(--space-state)', color: 'var(--danger)' }}>
            {getApiErrorMessage(error, 'Ошибка при загрузке продаж')}
          </div>
        ) : sales.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 'var(--space-state)', color: 'var(--text-muted)' }}>
            Список продаж пуст
          </div>
        ) : (
          <div>
            <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Номер</th>
                  <th>Дата</th>
                  <th>Клиент</th>
                  <th>Ответственный</th>
                  <th>Доставка</th>
                  <th>Тип цены</th>
                  <th>Сумма</th>
                  <th>Статус</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {sales.map((sale) => {
                  const actions = getAvailableSaleActions(sale, currentUser);
                  const tone = getSaleStatusTone(sale.status);
                  const actionMenu = {
                    items: [
                      {
                        key: 'view',
                        icon: <Eye size={16} />,
                        label: 'Просмотреть',
                        onClick: () => setSelectedSale(sale),
                      },
                      ...(actions.edit
                        ? [
                            {
                              key: 'edit',
                              icon: <Pencil size={16} />,
                              label: 'Редактировать',
                              onClick: () => navigate(`/sales/edit/${sale.id}`),
                            },
                          ]
                        : []),
                      ...(actions.confirm
                        ? [
                            {
                              key: 'confirm',
                              icon: <CheckCircle2 size={16} />,
                              label: 'Подтвердить',
                              disabled: isConfirmingSale,
                              onClick: () => handleConfirmSale(sale),
                            },
                          ]
                        : []),
                      ...(actions.cancel
                        ? [
                            {
                              key: 'cancel',
                              icon: <Ban size={16} />,
                              label: 'Отменить продажу',
                              disabled: isCancellingSale,
                              danger: true,
                              onClick: () => handleCancelSale(sale),
                            },
                          ]
                        : []),
                      ...(actions.unload
                        ? [
                            {
                              key: 'unload',
                              icon: <PackageCheck size={16} />,
                              label: 'Отгрузить',
                              disabled: isUnloadingSale,
                              onClick: () => handleUnloadSale(sale),
                            },
                          ]
                        : []),
                      ...(actions.markDelivered
                        ? [
                            {
                              key: 'mark-delivered',
                              icon: <Truck size={16} />,
                              label: 'Отметить доставку',
                              disabled: isUpdatingDelivery,
                              onClick: () => {
                                setDeliveryAction({ sale, status: 'delivered' });
                                setDeliveryNote(sale.delivery_note || '');
                              },
                            },
                          ]
                        : []),
                      ...(actions.markNotDelivered
                        ? [
                            {
                              key: 'mark-not-delivered',
                              icon: <XCircle size={16} />,
                              label: 'Не доставлено',
                              disabled: isUpdatingDelivery,
                              danger: true,
                              onClick: () => {
                                setDeliveryAction({ sale, status: 'not_delivered' });
                                setDeliveryNote(sale.delivery_note || '');
                              },
                            },
                          ]
                        : []),
                      ...(actions.markPaid
                        ? [
                            {
                              key: 'mark-paid',
                              icon: <WalletCards size={16} />,
                              label: 'Отметить оплату',
                              onClick: () => setPaymentSale(sale),
                            },
                          ]
                        : []),
                      {
                        key: 'invoice',
                        icon: <Printer size={16} />,
                        label: 'Накладная',
                        disabled: isInvoiceLoading && printingInvoiceId === sale.id,
                        onClick: () => handlePrintInvoice(sale.id),
                      },
                      ...(actions.delete
                        ? [
                            {
                              key: 'delete',
                              icon: <Trash2 size={16} />,
                              label: 'Удалить',
                              danger: true,
                              onClick: () => handleDelete(sale),
                            },
                          ]
                        : []),
                    ],
                  };

                  return (
                    <tr key={sale.id}>
                      <td className={styles.number}>{sale.number}</td>
                      <td>{new Date(sale.date).toLocaleDateString('ru-RU')}</td>
                      <td>
                        {sale.customer_name || '-'}
                        {sale.customer_phone ? (
                          <div style={{ color: 'var(--text-muted)', fontSize: '12px' }}>{sale.customer_phone}</div>
                        ) : null}
                      </td>
                      <td>{getDeliveryResponsibleLabel(sale)}</td>
                      <td>{getDeliveryStatusLabel(sale.delivery_status, sale.delivery_status_display)}</td>
                      <td>{sale.price_type_display || PRICE_TYPE_LABELS[sale.price_type || 'standard']}</td>
                      <td className={styles.total}>
                        {Number(sale.total_amount || 0).toLocaleString('ru-RU')} сом
                      </td>
                      <td>
                        <span className={`${styles.statusBadge} ${styles[`status${tone[0].toUpperCase()}${tone.slice(1)}`]}`}>
                          {getSaleStatusLabel(sale.status, sale.status_display, sale.submitted_to_admin_at)}
                        </span>
                      </td>
                      <td>
                        <div className={styles.actions}>
                          <DropdownMenu menu={actionMenu} trigger={['click']}>
                            <Button variant="outline" size="sm" className={styles.actionMenuButton}>
                              <MoreHorizontal size={16} />
                              Действия
                              <ChevronDown size={16} />
                            </Button>
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--space-md)' }}>
              <Pagination
                current={page}
                pageSize={pageSize}
                total={totalSales}
                showSizeChanger
                onChange={(nextPage, nextPageSize) => {
                  setPage(nextPage);
                  setPageSize(nextPageSize);
                }}
              />
            </div>
          </div>
        )}
      </Card>

      <Modal
        title={
          deliveryAction?.status === 'not_delivered' ? 'Отметить как не доставлен' : 'Отметить доставку'
        }
        open={Boolean(deliveryAction)}
        onCancel={() => {
          setDeliveryAction(null);
          setDeliveryNote('');
        }}
        onOk={handleDeliveryUpdate}
        confirmLoading={isUpdatingDelivery}
        okText={deliveryAction?.status === 'not_delivered' ? 'Сохранить' : 'Подтвердить'}
        cancelText="Отмена"
      >
        <AntInput.TextArea
          rows={4}
          value={deliveryNote}
          onChange={(event) => setDeliveryNote(event.target.value)}
          placeholder="Комментарий по доставке"
        />
      </Modal>


      <SaleItemsPreview sale={selectedSale} open={Boolean(selectedSale)} onClose={() => setSelectedSale(null)} />
      <MarkSalePaidModal sale={paymentSale} onClose={() => setPaymentSale(null)} />
    </div>
  );
};

export default SaleListPage;

