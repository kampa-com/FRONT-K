import { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Input as AntInput, Modal, Pagination, Select, Spin, message } from 'antd';
import {
  Ban,
  CheckCircle2,
  Eye,
  PackageCheck,
  Pencil,
  Plus,
  Printer,
  ShoppingCart,
  Trash2,
  Truck,
  WalletCards,
  XCircle,
} from 'lucide-react';
import { Button, Card } from '@/components/ui';
import {
  useApproveSalePaymentMutation,
  useCancelSaleMutation,
  useConfirmSaleMutation,
  useDeleteSaleMutation,
  useGetSalesQuery,
  useLazyGetSaleInvoiceQuery,
  useRejectSalePaymentMutation,
  useUnloadSaleMutation,
  useUpdateSaleDeliveryStatusMutation,
} from '@/api/saleApi';
import { selectCurrentUser } from '@/store/slices/authSlice';
import { openInvoicePrintWindow, printInvoice } from '@/utils/invoicePrint';
import { getRows, getTotal } from '@/utils/apiList';
import { PRICE_TYPE_LABELS } from '@/utils/pricing';
import {
  SALE_STATUS_OPTIONS,
  canReviewPayments,
  canUseWarehouseQueue,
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
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [rejectingSale, setRejectingSale] = useState(null);
  const [rejectNote, setRejectNote] = useState('');
  const [deliveryAction, setDeliveryAction] = useState(null);
  const [deliveryNote, setDeliveryNote] = useState('');
  const [selectedSale, setSelectedSale] = useState(null);
  const [paymentSale, setPaymentSale] = useState(null);
  const canAccessSalesList = ['super_admin', 'company_admin', 'manager', 'agent'].includes(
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

    next.page = page;
    next.page_size = pageSize;

    return next;
  }, [onCreditFilter, page, pageSize, saleTypeFilter, statusFilter]);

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
  const [approveSalePayment, { isLoading: isApprovingPayment }] = useApproveSalePaymentMutation();
  const [rejectSalePayment, { isLoading: isRejectingPayment }] = useRejectSalePaymentMutation();
  const [getSaleInvoice, { isFetching: isInvoiceLoading }] = useLazyGetSaleInvoiceQuery();

  const sales = getRows(data);
  const totalSales = getTotal(data);
  const canCreateSaleRequest = ['super_admin', 'company_admin', 'manager', 'agent'].includes(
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
      printInvoice(invoice, printWindow);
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
      await confirmSale(sale.id).unwrap();
      message.success('Продажа подтверждена и отправлена на склад');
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

  const handleApprovePayment = async (sale) => {
    try {
      await approveSalePayment(sale.id).unwrap();
      message.success('Оплата подтверждена');
    } catch (err) {
      console.error('Approve sale payment error:', err);
      message.error(getApiErrorMessage(err, 'Не удалось подтвердить оплату'));
    }
  };

  const handleRejectPayment = async () => {
    if (!rejectingSale) {
      return;
    }

    try {
      await rejectSalePayment({ id: rejectingSale.id, note: rejectNote }).unwrap();
      message.success('Оплата отклонена');
      setRejectingSale(null);
      setRejectNote('');
    } catch (err) {
      console.error('Reject sale payment error:', err);
      message.error(getApiErrorMessage(err, 'Не удалось отклонить оплату'));
    }
  };

  if (!canAccessSalesList) {
    return (
      <div className={styles.container}>
        <Card>
          <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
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
        <div style={{ display: 'flex', gap: '12px', marginLeft: 'auto', flexWrap: 'wrap' }}>
          {canUseWarehouseQueue(currentUser?.role) && (
            <Button variant="outline" onClick={() => navigate('/sales/warehouse-queue')}>
              <Truck size={18} />
              Очередь склада
            </Button>
          )}
          {canReviewPayments(currentUser?.role) && (
            <Button variant="outline" onClick={() => navigate('/sales/payment-review')}>
              <WalletCards size={18} />
              Проверка оплаты
            </Button>
          )}
          <Button variant="outline" onClick={() => navigate('/sales/deliveries')}>
            <PackageCheck size={18} />
            Доставки
          </Button>
          <Button variant="outline" onClick={() => navigate('/sales/create', { state: { saleType: 'retail' } })}>
            <ShoppingCart size={18} />
            Касса по штрихкоду
          </Button>
          {canCreateSaleRequest && (
            <Button onClick={() => navigate('/sales/create')}>
              <Plus size={18} />
              {currentUser?.role === 'agent' ? 'Заявка на продажу' : 'Создать продажу'}
            </Button>
          )}
        </div>
      </div>

      <Card>
        <div className={styles.filterBar}>
          <label>Фильтры:</label>
          <Select
            placeholder="Статус"
            value={statusFilter}
            onChange={(value) => {
              setPage(1);
              setStatusFilter(value);
            }}
            allowClear
            options={SALE_STATUS_OPTIONS}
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
          />
        </div>

        {isLoading ? (
          <div style={{ textAlign: 'center', padding: '50px' }}>
            <Spin size="large" />
          </div>
        ) : error ? (
          <div style={{ textAlign: 'center', padding: '50px', color: '#b91c1c' }}>
            {getApiErrorMessage(error, 'Ошибка при загрузке продаж')}
          </div>
        ) : sales.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '50px', color: '#999' }}>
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

                  return (
                    <tr key={sale.id}>
                      <td className={styles.number}>{sale.number}</td>
                      <td>{new Date(sale.date).toLocaleDateString('ru-RU')}</td>
                      <td>
                        {sale.customer_name || '-'}
                        {sale.customer_phone ? (
                          <div style={{ color: '#6b7280', fontSize: '12px' }}>{sale.customer_phone}</div>
                        ) : null}
                      </td>
                      <td>{getDeliveryResponsibleLabel(sale)}</td>
                      <td>{getDeliveryStatusLabel(sale.delivery_status, sale.delivery_status_display)}</td>
                      <td>{sale.price_type_display || PRICE_TYPE_LABELS[sale.price_type || 'standard']}</td>
                      <td className={styles.total}>
                        {Number(sale.total_amount || 0).toLocaleString('ru-RU')} KGS
                      </td>
                      <td>
                        <span className={`${styles.statusBadge} ${styles[`status${tone[0].toUpperCase()}${tone.slice(1)}`]}`}>
                          {getSaleStatusLabel(sale.status, sale.status_display)}
                        </span>
                      </td>
                      <td>
                        <div className={styles.actions}>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setSelectedSale(sale)}
                          >
                            <Eye size={18} />
                          </Button>
                          {actions.edit && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => navigate(`/sales/edit/${sale.id}`)}
                            >
                              <Pencil size={18} />
                            </Button>
                          )}
                          {actions.confirm && (
                            <Button
                              variant="ghost"
                              size="icon"
                              loading={isConfirmingSale}
                              onClick={() => handleConfirmSale(sale)}
                            >
                              <CheckCircle2 size={18} />
                            </Button>
                          )}
                          {actions.cancel && (
                            <Button
                              variant="ghost"
                              size="icon"
                              danger
                              loading={isCancellingSale}
                              onClick={() => handleCancelSale(sale)}
                            >
                              <Ban size={18} />
                            </Button>
                          )}
                          {actions.unload && (
                            <Button
                              variant="ghost"
                              size="icon"
                              loading={isUnloadingSale}
                              onClick={() => handleUnloadSale(sale)}
                            >
                              <PackageCheck size={18} />
                            </Button>
                          )}
                          {actions.markDelivered && (
                            <Button
                              variant="ghost"
                              size="icon"
                              loading={isUpdatingDelivery}
                              onClick={() => {
                                setDeliveryAction({ sale, status: 'delivered' });
                                setDeliveryNote(sale.delivery_note || '');
                              }}
                            >
                              <Truck size={18} />
                            </Button>
                          )}
                          {actions.markNotDelivered && (
                            <Button
                              variant="ghost"
                              size="icon"
                              danger
                              loading={isUpdatingDelivery}
                              onClick={() => {
                                setDeliveryAction({ sale, status: 'not_delivered' });
                                setDeliveryNote(sale.delivery_note || '');
                              }}
                            >
                              <XCircle size={18} />
                            </Button>
                          )}
                          {actions.markPaid && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setPaymentSale(sale)}
                            >
                              <WalletCards size={18} />
                            </Button>
                          )}
                          {actions.approvePayment && (
                            <Button
                              variant="ghost"
                              size="icon"
                              loading={isApprovingPayment}
                              onClick={() => handleApprovePayment(sale)}
                            >
                              <CheckCircle2 size={18} />
                            </Button>
                          )}
                          {actions.rejectPayment && (
                            <Button
                              variant="ghost"
                              size="icon"
                              danger
                              onClick={() => setRejectingSale(sale)}
                            >
                              <XCircle size={18} />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            loading={isInvoiceLoading && printingInvoiceId === sale.id}
                            onClick={() => handlePrintInvoice(sale.id)}
                          >
                            <Printer size={18} />
                          </Button>
                          {actions.delete && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDelete(sale)}
                            >
                              <Trash2 size={18} />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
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

      <Modal
        title="Отклонить оплату"
        open={Boolean(rejectingSale)}
        onCancel={() => {
          setRejectingSale(null);
          setRejectNote('');
        }}
        onOk={handleRejectPayment}
        confirmLoading={isRejectingPayment}
        okText="Отклонить"
        cancelText="Отмена"
      >
        <AntInput.TextArea
          rows={3}
          value={rejectNote}
          onChange={(event) => setRejectNote(event.target.value)}
          placeholder="Причина отклонения"
        />
      </Modal>

      <SaleItemsPreview sale={selectedSale} open={Boolean(selectedSale)} onClose={() => setSelectedSale(null)} />
      <MarkSalePaidModal sale={paymentSale} onClose={() => setPaymentSale(null)} />
    </div>
  );
};

export default SaleListPage;
