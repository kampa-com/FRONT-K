import { useEffect, useState } from 'react';
import { Button, Card, CardContent } from '@/components/ui';
import { MapPin, Navigation, PackageCheck, Truck } from 'lucide-react';
import { Spin, message } from 'antd';
import {
  useArrivePurchaseDeliveryMutation,
  useGetMyPurchaseDeliveriesQuery,
  useStartPurchaseDeliveryMutation,
} from '@/api/purchaseApi';
import {
  useGetMySaleDeliveriesQuery,
  useMarkSalePaidMutation,
  useUpdateSaleDeliveryStatusMutation,
} from '@/api/saleApi';
import { getRows, getTotal } from '@/utils/apiList';
import styles from './DriverDashboardPage.module.scss';
const formatAmount = (value) => `${Number(value || 0).toLocaleString('ru-RU')} KGS`;
const formatDate = (value) => (value ? new Date(value).toLocaleDateString('ru-RU') : '-');

const getErrorMessage = (error, fallback) => {
  if (error?.data?.detail) {
    return error.data.detail;
  }

  if (error?.data) {
    const firstEntry = Object.entries(error.data)[0];
    if (firstEntry) {
      const [field, value] = firstEntry;
      return `${field}: ${Array.isArray(value) ? value[0] : value}`;
    }
  }

  return fallback;
};

const DriverDashboardPage = () => {
  const [notes, setNotes] = useState({});
  const { data, isLoading, error } = useGetMyPurchaseDeliveriesQuery({ page_size: 8 });
  const {
    data: salesData,
    isLoading: isLoadingSales,
    error: salesError,
  } = useGetMySaleDeliveriesQuery({ page_size: 8 });
  const [startDelivery, { isLoading: isStarting }] = useStartPurchaseDeliveryMutation();
  const [arriveDelivery, { isLoading: isArriving }] = useArrivePurchaseDeliveryMutation();
  const [updateSaleDeliveryStatus, { isLoading: isUpdatingSaleDelivery }] = useUpdateSaleDeliveryStatusMutation();
  const [markSalePaid, { isLoading: isMarkingSalePaid }] = useMarkSalePaidMutation();
  const deliveries = getRows(data);
  const saleDeliveries = getRows(salesData);
  const totalDeliveries = getTotal(data);

  useEffect(() => {
    if (error) {
      message.error(getErrorMessage(error, 'Ошибка при загрузке доставок водителя'));
    }
    if (salesError) {
      message.error(getErrorMessage(salesError, 'Ошибка при загрузке доставок продаж'));
    }
  }, [error, salesError]);

  const setNote = (id, value) => {
    setNotes((prev) => ({ ...prev, [id]: value }));
  };

  const handleStart = async (delivery) => {
    try {
      await startDelivery({ id: delivery.id, note: notes[delivery.id] || 'Выехал к поставщику' }).unwrap();
      message.success('Доставка начата');
      setNote(delivery.id, '');
    } catch (startError) {
      console.error('Start purchase delivery error:', startError);
      message.error(getErrorMessage(startError, 'Не удалось начать доставку'));
    }
  };

  const handleArrive = async (delivery) => {
    try {
      await arriveDelivery({ id: delivery.id, note: notes[delivery.id] || 'Прибыл на склад' }).unwrap();
      message.success('Прибытие на склад отмечено');
      setNote(delivery.id, '');
    } catch (arriveError) {
      console.error('Arrive purchase delivery error:', arriveError);
      message.error(getErrorMessage(arriveError, 'Не удалось отметить прибытие'));
    }
  };

  const handleSaleDeliveryStatus = async (sale, deliveryStatus) => {
    try {
      await updateSaleDeliveryStatus({
        id: sale.id,
        delivery_status: deliveryStatus,
        note: notes[`sale-${sale.id}`] || '',
      }).unwrap();
      message.success(deliveryStatus === 'delivered' ? 'Продажа доставлена' : 'Недоставка отмечена');
      setNote(`sale-${sale.id}`, '');
    } catch (statusError) {
      console.error('Update sale delivery status error:', statusError);
      message.error(getErrorMessage(statusError, 'Не удалось обновить доставку продажи'));
    }
  };

  const handleMarkSalePaid = async (sale) => {
    try {
      await markSalePaid({ id: sale.id }).unwrap();
      message.success('Оплата отправлена на проверку');
    } catch (statusError) {
      console.error('Mark sale paid error:', statusError);
      message.error(getErrorMessage(statusError, 'Не удалось отметить оплату продажи'));
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.hero}>
        <div>
          <div className={styles.titleSection}>
            <Truck className={styles.icon} />
            <h1 className={styles.title}>Кабинет водителя</h1>
          </div>
          <p className={styles.muted}>Закупки, назначенные вам для доставки от поставщика на склад.</p>
        </div>
        <div className={styles.counter}>
          <strong>{totalDeliveries}</strong>
          <span>закупок в доставке</span>
        </div>
      </div>

      {isLoading || isLoadingSales ? (
        <div style={{ textAlign: 'center', padding: '50px' }}>
          <Spin size="large" />
        </div>
      ) : deliveries.length === 0 && saleDeliveries.length === 0 ? (
        <Card>
          <CardContent>
            <div className={styles.empty}>Назначенных доставок пока нет</div>
          </CardContent>
        </Card>
      ) : (
        <>
          {saleDeliveries.length > 0 && (
            <div className={styles.deliveryGrid}>
              {saleDeliveries.map((sale) => (
                <Card key={`sale-${sale.id}`} className={styles.deliveryCard}>
                  <CardContent>
                    <div className={styles.cardHeader}>
                      <div>
                        <span className={styles.number}>{sale.number}</span>
                        <div className={styles.muted}>Продажа · {formatDate(sale.date)}</div>
                      </div>
                      <span className={styles.statusBadge}>
                        {sale.delivery_status_display || sale.delivery_status}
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
                      placeholder="Комментарий по доставке клиенту"
                      value={notes[`sale-${sale.id}`] || ''}
                      onChange={(event) => setNote(`sale-${sale.id}`, event.target.value)}
                    />

                    <div className={styles.actions}>
                      {sale.status === 'shipped' && (
                        <>
                          <Button
                            loading={isUpdatingSaleDelivery}
                            disabled={sale.delivery_status === 'delivered'}
                            onClick={() => handleSaleDeliveryStatus(sale, 'delivered')}
                          >
                            <MapPin size={16} />
                            Доставлен
                          </Button>
                          <Button
                            variant="outline"
                            danger
                            loading={isUpdatingSaleDelivery}
                            disabled={sale.delivery_status === 'not_delivered'}
                            onClick={() => handleSaleDeliveryStatus(sale, 'not_delivered')}
                          >
                            Не доставлен
                          </Button>
                        </>
                      )}
                      {sale.status === 'delivered' && (
                        <Button loading={isMarkingSalePaid} onClick={() => handleMarkSalePaid(sale)}>
                          <PackageCheck size={16} />
                          Оплачено
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {deliveries.length > 0 && (
            <div className={styles.deliveryGrid}>
              {deliveries.map((delivery) => (
            <Card key={delivery.id} className={styles.deliveryCard}>
              <CardContent>
                <div className={styles.cardHeader}>
                  <div>
                    <span className={styles.number}>{delivery.number}</span>
                    <div className={styles.muted}>{formatDate(delivery.date)}</div>
                  </div>
                  <span className={styles.statusBadge}>{delivery.status_display || delivery.status}</span>
                </div>

                <div className={styles.factList}>
                  <div>
                    <span>Поставщик</span>
                    <strong>{delivery.supplier_name || '-'}</strong>
                  </div>
                  <div>
                    <span>Водитель</span>
                    <strong>{delivery.assigned_driver_name || '-'}</strong>
                  </div>
                  <div>
                    <span>Сумма</span>
                    <strong>{formatAmount(delivery.total_amount)}</strong>
                  </div>
                  <div>
                    <span>Баланс</span>
                    <strong>{formatAmount(delivery.balance)}</strong>
                  </div>
                </div>

                <textarea
                  className={styles.note}
                  placeholder="Комментарий по доставке"
                  value={notes[delivery.id] || ''}
                  onChange={(event) => setNote(delivery.id, event.target.value)}
                />

                <div className={styles.actions}>
                  {delivery.status === 'assigned' && (
                    <Button loading={isStarting} onClick={() => handleStart(delivery)}>
                      <Navigation size={16} />
                      Начать доставку
                    </Button>
                  )}
                  {delivery.status === 'in_transit' && (
                    <Button loading={isArriving} onClick={() => handleArrive(delivery)}>
                      <MapPin size={16} />
                      Прибыл на склад
                    </Button>
                  )}
                  {!['assigned', 'in_transit'].includes(delivery.status) && (
                    <span className={styles.muted}>
                      <PackageCheck size={16} /> Ожидает следующего этапа
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default DriverDashboardPage;
