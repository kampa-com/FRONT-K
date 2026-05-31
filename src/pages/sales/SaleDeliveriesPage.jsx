import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Pagination, Select, Spin, message } from 'antd';
import { CheckCircle2, Eye, ShoppingCart, Truck, XCircle } from 'lucide-react';
import { Button, Card, CardContent } from '@/components/ui';
import {
  useGetMySaleDeliveriesQuery,
  useMarkSalePaidMutation,
  useUpdateSaleDeliveryStatusMutation,
} from '@/api/saleApi';
import { selectCurrentUser } from '@/store/slices/authSlice';
import {
  DELIVERY_STATUS_OPTIONS,
  canUseDeliveryCabinet,
  getApiErrorMessage,
  getAvailableSaleActions,
  getDeliveryResponsibleLabel,
  getDeliveryStatusLabel,
  getSaleStatusLabel,
  getSaleStatusTone,
} from './saleWorkflow';
import { getRows, getTotal } from '@/utils/apiList';
import SaleItemsPreview from './SaleItemsPreview';
import styles from './SaleDeliveriesPage.module.scss';

const formatAmount = (value) => `${Number(value || 0).toLocaleString('ru-RU')} KGS`;
const formatDate = (value) => (value ? new Date(value).toLocaleDateString('ru-RU') : '-');

const SaleDeliveriesPage = () => {
  const currentUser = useSelector(selectCurrentUser);
  const canAccessDeliveries = canUseDeliveryCabinet(currentUser?.role);
  const [notes, setNotes] = useState({});
  const [deliveryFilter, setDeliveryFilter] = useState(undefined);
  const [selectedSale, setSelectedSale] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const queryParams = useMemo(
    () => ({
      page,
      page_size: pageSize,
      ...(deliveryFilter ? { delivery_status: deliveryFilter } : {}),
    }),
    [deliveryFilter, page, pageSize]
  );
  const { data, isLoading, error } = useGetMySaleDeliveriesQuery(queryParams, {
    skip: !canAccessDeliveries,
  });
  const [updateSaleDeliveryStatus, { isLoading: isUpdatingSaleDelivery }] =
    useUpdateSaleDeliveryStatusMutation();
  const [markSalePaid, { isLoading: isMarkingSalePaid }] = useMarkSalePaidMutation();
  const deliveries = getRows(data);
  const totalDeliveries = getTotal(data);

  const setNote = (id, value) => {
    setNotes((prev) => ({ ...prev, [id]: value }));
  };

  const handleSaleDeliveryStatus = async (sale, deliveryStatus) => {
    try {
      await updateSaleDeliveryStatus({
        id: sale.id,
        delivery_status: deliveryStatus,
        note: notes[`sale-${sale.id}`] || '',
      }).unwrap();
      message.success(deliveryStatus === 'delivered' ? 'Доставка отмечена' : 'Недоставка отмечена');
      setNote(`sale-${sale.id}`, '');
    } catch (statusError) {
      console.error('Update sale delivery status error:', statusError);
      message.error(getApiErrorMessage(statusError, 'Не удалось обновить статус доставки'));
    }
  };

  const handleMarkSalePaid = async (sale) => {
    try {
      await markSalePaid({ id: sale.id }).unwrap();
      message.success('Оплата отправлена на проверку');
    } catch (statusError) {
      console.error('Mark sale paid error:', statusError);
      message.error(getApiErrorMessage(statusError, 'Не удалось отметить оплату'));
    }
  };

  useEffect(() => {
    if (error) {
      message.error(getApiErrorMessage(error, 'Ошибка при загрузке доставок'));
    }
  }, [error]);

  if (!canAccessDeliveries) {
    return (
      <div className={styles.container}>
        <Card>
          <CardContent>
            <div className={styles.empty}>Кабинет доставок продаж недоступен для вашей роли</div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.hero}>
        <div>
          <div className={styles.titleSection}>
            <Truck className={styles.icon} />
            <h1 className={styles.title}>Кабинет доставок</h1>
          </div>
          <p className={styles.muted}>
            Здесь собраны продажи, которые ждут отметки доставки или оплаты для текущей роли.
          </p>
        </div>
        <div className={styles.counter}>
          <strong>{totalDeliveries}</strong>
          <span>активных доставок</span>
        </div>
      </div>

      <div className={styles.toolbar}>
        <Select
          placeholder="Статус доставки"
          value={deliveryFilter}
          onChange={(value) => {
            setPage(1);
            setDeliveryFilter(value);
          }}
          allowClear
          options={DELIVERY_STATUS_OPTIONS}
        />
      </div>

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '50px' }}>
          <Spin size="large" />
        </div>
      ) : deliveries.length === 0 ? (
        <Card>
          <CardContent>
            <div className={styles.empty}>Для этой выборки пока нет доставок</div>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className={styles.deliveryGrid}>
            {deliveries.map((sale) => {
              const actions = getAvailableSaleActions(sale, currentUser);
              const tone = getSaleStatusTone(sale.status);

              return (
                <Card key={`sale-${sale.id}`} className={styles.deliveryCard}>
                  <CardContent>
                    <div className={styles.cardHeader}>
                      <div>
                        <span className={styles.number}>{sale.number}</span>
                        <div className={styles.muted}>Продажа · {formatDate(sale.date)}</div>
                      </div>
                      <span
                        className={`${styles.statusBadge} ${styles[`status${tone[0].toUpperCase()}${tone.slice(1)}`]}`}
                      >
                        {getSaleStatusLabel(sale.status, sale.status_display)}
                      </span>
                    </div>

                    <div className={styles.factList}>
                      <div>
                        <span>Клиент</span>
                        <strong>{sale.customer_name || '-'}</strong>
                      </div>
                      <div>
                        <span>Склад</span>
                        <strong>{sale.warehouse_name || '-'}</strong>
                      </div>
                      <div>
                        <span>Доставка</span>
                        <strong>{getDeliveryResponsibleLabel(sale)}</strong>
                      </div>
                      <div>
                        <span>Статус доставки</span>
                        <strong>{getDeliveryStatusLabel(sale.delivery_status, sale.delivery_status_display)}</strong>
                      </div>
                      <div>
                        <span>Сумма</span>
                        <strong>{formatAmount(sale.total_amount)}</strong>
                      </div>
                      <div>
                        <span>Баланс</span>
                        <strong>{formatAmount(sale.balance)}</strong>
                      </div>
                    </div>

                    <textarea
                      className={styles.note}
                      placeholder="Комментарий по доставке"
                      value={notes[`sale-${sale.id}`] || ''}
                      onChange={(event) => setNote(`sale-${sale.id}`, event.target.value)}
                    />

                    <div className={styles.actions}>
                      <Button variant="outline" onClick={() => setSelectedSale(sale)}>
                        <Eye size={16} />
                        Товары
                      </Button>
                      {actions.markDelivered && (
                        <Button
                          loading={isUpdatingSaleDelivery}
                          onClick={() => handleSaleDeliveryStatus(sale, 'delivered')}
                        >
                          <CheckCircle2 size={16} />
                          Доставлен
                        </Button>
                      )}
                      {actions.markNotDelivered && (
                        <Button
                          variant="outline"
                          danger
                          loading={isUpdatingSaleDelivery}
                          onClick={() => handleSaleDeliveryStatus(sale, 'not_delivered')}
                        >
                          <XCircle size={16} />
                          Не доставлен
                        </Button>
                      )}
                      {actions.markPaid && (
                        <Button loading={isMarkingSalePaid} onClick={() => handleMarkSalePaid(sale)}>
                          <ShoppingCart size={16} />
                          Оплачено
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
            <Pagination
              current={page}
              pageSize={pageSize}
              total={totalDeliveries}
              showSizeChanger
              onChange={(nextPage, nextPageSize) => {
                setPage(nextPage);
                setPageSize(nextPageSize);
              }}
            />
          </div>
        </>
      )}

      <SaleItemsPreview sale={selectedSale} open={Boolean(selectedSale)} onClose={() => setSelectedSale(null)} />
    </div>
  );
};

export default SaleDeliveriesPage;
