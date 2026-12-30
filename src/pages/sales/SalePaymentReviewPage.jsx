import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Input as AntInput, Modal, Pagination, Spin, message } from 'antd';
import { CheckCircle2, Eye, WalletCards, XCircle } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import {
  useApproveSalePaymentMutation,
  useGetSalesPaymentReviewQueueQuery,
  useRejectSalePaymentMutation,
} from '@/api/saleApi';
import {
  getApiErrorMessage,
  getDeliveryStatusLabel,
  getSaleStatusLabel,
} from './saleWorkflow';
import { getRows, getTotal } from '@/utils/apiList';
import styles from './SaleListPage.module.scss';

const formatAmount = (value) => `${Number(value || 0).toLocaleString('ru-RU')} сом`;
const formatDate = (value) => (value ? new Date(value).toLocaleDateString('ru-RU') : '-');
const formatDateTime = (value) => (value ? new Date(value).toLocaleString('ru-RU') : '-');

const getDeliveryResponsibleDisplay = (sale) =>
  sale.delivery_responsible_type_display ||
  {
    agent: 'Агент',
    pickup: 'Самовывоз',
  }[sale.delivery_responsible_type] ||
  '-';

const getResponsibleName = (sale) => sale.assigned_agent_name || '-';

const SalePaymentReviewPage = () => {
  const navigate = useNavigate();
  const [rejectingSale, setRejectingSale] = useState(null);
  const [rejectNote, setRejectNote] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const { data, isLoading, error } = useGetSalesPaymentReviewQueueQuery({
    page,
    page_size: pageSize,
  });
  const [approveSalePayment, { isLoading: isApprovingPayment }] = useApproveSalePaymentMutation();
  const [rejectSalePayment, { isLoading: isRejectingPayment }] = useRejectSalePaymentMutation();
  const sales = getRows(data);
  const totalSales = getTotal(data);

  const handleApprovePayment = async (sale) => {
    try {
      await approveSalePayment(sale.id).unwrap();
      message.success('Оплата подтверждена');
    } catch (approveError) {
      console.error('Approve sale payment error:', approveError);
      message.error(getApiErrorMessage(approveError, 'Не удалось подтвердить оплату'));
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
    } catch (rejectError) {
      console.error('Reject sale payment error:', rejectError);
      message.error(getApiErrorMessage(rejectError, 'Не удалось отклонить оплату'));
    }
  };

  useEffect(() => {
    if (error) {
      message.error(getApiErrorMessage(error, 'Ошибка при загрузке заявок на подтверждение оплаты'));
    }
  }, [error]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <WalletCards className={styles.icon} />
          <h1 className={styles.title}>Заявки на подтверждение оплаты</h1>
        </div>
      </div>

      <Card>
        {isLoading ? (
          <div style={{ textAlign: 'center', padding: 'var(--space-state)' }}>
            <Spin size="large" />
          </div>
        ) : sales.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 'var(--space-state)', color: 'var(--text-muted)' }}>
            Нет заявок на подтверждение оплаты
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
                    <th>Тип доставки</th>
                    <th>Ответственный</th>
                    <th>Сумма продажи</th>
                    <th>Агент указал</th>
                    <th>Когда отмечено</th>
                    <th>Кто отметил</th>
                    <th>Статус</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.map((sale) => (
                    <tr key={sale.id}>
                      <td className={styles.number}>{sale.number}</td>
                      <td>{formatDate(sale.date)}</td>
                      <td>{sale.customer_name || '-'}</td>
                      <td>{getDeliveryResponsibleDisplay(sale)}</td>
                      <td>{getResponsibleName(sale)}</td>
                      <td className={styles.total}>{formatAmount(sale.total_amount)}</td>
                      <td className={styles.total}>
                        {sale.payment_marked_amount == null
                          ? '-'
                          : formatAmount(sale.payment_marked_amount)}
                      </td>
                      <td>{formatDateTime(sale.payment_marked_at)}</td>
                      <td>{sale.payment_marked_by_name || '-'}</td>
                      <td>
                        <div>{getSaleStatusLabel(sale.status, sale.status_display, sale.submitted_to_admin_at)}</div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '12px' }}>
                          {getDeliveryStatusLabel(sale.delivery_status, sale.delivery_status_display)}
                        </div>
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
                          <Button loading={isApprovingPayment} onClick={() => handleApprovePayment(sale)}>
                            <CheckCircle2 size={16} />
                            Подтвердить
                          </Button>
                          <Button variant="outline" danger onClick={() => setRejectingSale(sale)}>
                            <XCircle size={16} />
                            Отклонить
                          </Button>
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
          placeholder="Причина отказа"
        />
      </Modal>
    </div>
  );
};

export default SalePaymentReviewPage;
