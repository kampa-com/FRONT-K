import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card } from '@/components/ui';
import { CheckCircle2, ShoppingCart, Plus, Eye, Printer, Trash2, XCircle } from 'lucide-react';
import { Input as AntInput, Modal, Spin, message, Select } from 'antd';
import {
  useApproveSalePaymentMutation,
  useConfirmSaleMutation,
  useDeleteSaleMutation,
  useGetSalesQuery,
  useLazyGetSaleInvoiceQuery,
  useRejectSalePaymentMutation,
} from '@/api/saleApi';
import { openInvoicePrintWindow, printInvoice } from '@/utils/invoicePrint';
import { PRICE_TYPE_LABELS } from '@/utils/pricing';
import styles from './SaleListPage.module.scss';

const SaleListPage = () => {
  const navigate = useNavigate();
  const [printingInvoiceId, setPrintingInvoiceId] = useState(null);
  const [onCreditFilter, setOnCreditFilter] = useState(undefined);
  const [rejectingSale, setRejectingSale] = useState(null);
  const [rejectNote, setRejectNote] = useState('');
  const params = {};

  if (onCreditFilter !== undefined) {
    params.on_credit = onCreditFilter;
  }

  const { data, isLoading, error } = useGetSalesQuery(params);
  const [deleteSale] = useDeleteSaleMutation();
  const [confirmSale, { isLoading: isConfirmingSale }] = useConfirmSaleMutation();
  const [approveSalePayment, { isLoading: isApprovingPayment }] = useApproveSalePaymentMutation();
  const [rejectSalePayment, { isLoading: isRejectingPayment }] = useRejectSalePaymentMutation();
  const [getSaleInvoice, { isFetching: isInvoiceLoading }] = useLazyGetSaleInvoiceQuery();

  const sales = data?.results || [];

  const handleDelete = async (id) => {
    try {
      await deleteSale(id).unwrap();
      message.success('Продажа успешно удалена');
    } catch (err) {
      message.error('Ошибка при удалении продажи');
    }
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
      message.success('Продажа подтверждена');
    } catch (err) {
      console.error('Confirm sale error:', err);
      message.error(err?.data?.detail || 'Не удалось подтвердить продажу');
    }
  };

  const handleApprovePayment = async (sale) => {
    try {
      await approveSalePayment(sale.id).unwrap();
      message.success('Оплата подтверждена');
    } catch (err) {
      console.error('Approve sale payment error:', err);
      message.error(err?.data?.detail || 'Не удалось подтвердить оплату');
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
      message.error(err?.data?.detail || 'Не удалось отклонить оплату');
    }
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case 'draft':
        return 'Черновик';
      case 'confirmed':
        return 'Подтверждена';
      case 'shipped':
        return 'Отгружена';
      case 'delivered':
        return 'Доставлена';
      case 'payment_pending':
        return 'Оплата на проверке';
      case 'payment_rejected':
        return 'Оплата отклонена';
      case 'completed':
        return 'Завершена';
      case 'cancelled':
        return 'Отменена';
      default:
        return status;
    }
  };

  const getStatusClass = (status) => {
    switch (status) {
      case 'draft':
        return styles.statusDraft;
      case 'confirmed':
      case 'shipped':
      case 'payment_pending':
        return styles.statusPending;
      case 'delivered':
      case 'completed':
        return styles.statusCompleted;
      case 'payment_rejected':
      case 'cancelled':
        return styles.statusCancelled;
      default:
        return '';
    }
  };

  const getDeliveryStatusLabel = (status, statusDisplay) =>
    statusDisplay ||
    {
      pending: 'Ожидает',
      delivered: 'Доставлен',
      not_delivered: 'Не доставлен',
    }[status] ||
    '-';
  const getDeliveryResponsible = (sale) => {
    if (sale.delivery_responsible_type === 'pickup') {
      return 'Самовывоз';
    }

    if (sale.delivery_responsible_type === 'driver') {
      return sale.assigned_driver_name || 'Водитель';
    }

    return sale.assigned_agent_name || 'Агент';
  };

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке продаж');
    }
  }, [error]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <ShoppingCart className={styles.icon} />
          <h1 className={styles.title}>Продажи</h1>
        </div>
        <div style={{ display: 'flex', gap: '12px', marginLeft: 'auto' }}>
          <Button variant="outline" onClick={() => navigate('/sales/pos')}>
            <ShoppingCart size={20} />
            Касса по штрихкоду
          </Button>
          <Button onClick={() => navigate('/sales/create')}>
            <Plus size={20} />
            Создать продажу
          </Button>
        </div>
      </div>

      <Card>
        <div className={styles.filterBar}>
          <label>Фильтр:</label>
          <Select
            placeholder="Товар в долг"
            value={onCreditFilter}
            onChange={setOnCreditFilter}
            allowClear
            options={[
              { value: true, label: 'В долг' },
              { value: false, label: 'Оплачено' },
            ]}
          />
        </div>

        {isLoading ? (
          <div style={{ textAlign: 'center', padding: '50px' }}>
            <Spin size="large" />
          </div>
        ) : sales.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '50px', color: '#999' }}>
            Список продаж пуст
          </div>
        ) : (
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
                {sales.map((sale) => (
                  <tr key={sale.id}>
                    <td className={styles.number}>{sale.number}</td>
                    <td>{new Date(sale.date).toLocaleDateString('ru-RU')}</td>
                    <td>{sale.customer_name || sale.customer?.name || '-'}</td>
                    <td>{getDeliveryResponsible(sale)}</td>
                    <td>{getDeliveryStatusLabel(sale.delivery_status, sale.delivery_status_display)}</td>
                    <td>{sale.price_type_display || PRICE_TYPE_LABELS[sale.price_type || 'standard']}</td>
                    <td className={styles.total}>
                      {Number(sale.total_amount || 0).toLocaleString('ru-RU')} KGS
                    </td>
                    <td>
                      <span className={`${styles.statusBadge} ${getStatusClass(sale.status)}`}>
                        {getStatusLabel(sale.status)}
                      </span>
                    </td>
                    <td>
                      <div className={styles.actions}>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => navigate(`/sales/edit/${sale.id}`)}
                        >
                          <Eye size={18} />
                        </Button>
                        {sale.status === 'draft' && (
                          <Button
                            variant="ghost"
                            size="icon"
                            loading={isConfirmingSale}
                            onClick={() => handleConfirmSale(sale)}
                          >
                            <CheckCircle2 size={18} />
                          </Button>
                        )}
                        {sale.status === 'payment_pending' && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              loading={isApprovingPayment}
                              onClick={() => handleApprovePayment(sale)}
                            >
                              <CheckCircle2 size={18} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              danger
                              onClick={() => setRejectingSale(sale)}
                            >
                              <XCircle size={18} />
                            </Button>
                          </>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          loading={isInvoiceLoading && printingInvoiceId === sale.id}
                          onClick={() => handlePrintInvoice(sale.id)}
                        >
                          <Printer size={18} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(sale.id)}
                        >
                          <Trash2 size={18} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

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
    </div>
  );
};

export default SaleListPage;
