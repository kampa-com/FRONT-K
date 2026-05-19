import { useEffect, useState } from 'react';
import { Button, Card, CardContent } from '@/components/ui';
import {
  ArrowRight,
  CalendarDays,
  ClipboardList,
  MapPin,
  Navigation,
  Route,
  Truck,
  UserRound,
  Warehouse,
} from 'lucide-react';
import { Spin, message } from 'antd';
import {
  useGetMySaleDeliveriesQuery,
  useMarkSaleDeliveredMutation,
  useStartSaleDeliveryMutation,
} from '@/api/saleApi';
import styles from './PurchaseListPage.module.scss';

const DELIVERY_STATUS_LABELS = {
  draft: 'Черновик',
  pending: 'Ожидает',
  assigned: 'Назначен водителю',
  in_transit: 'В пути',
  delivered: 'Доставлен',
  completed: 'Завершен',
  cancelled: 'Отменен',
};

const toList = (data) => (Array.isArray(data) ? data : data?.results || []);
const getStatusLabel = (status) => DELIVERY_STATUS_LABELS[status] || status || '-';

const getStatusClass = (styles, status) => {
  switch (status) {
    case 'assigned':
      return styles.statusConfirmed;
    case 'in_transit':
      return styles.statusDraft;
    case 'delivered':
    case 'completed':
      return styles.statusCompleted;
    case 'cancelled':
      return styles.statusCancelled;
    default:
      return '';
  }
};

const getLocationDetails = (location) => location?.address || location?.city || location?.phone || '';
const getWarehouseName = (sale) => sale.warehouse_name || sale.warehouse?.name || '-';
const getWarehouseDetails = (sale) => sale.warehouse_address || getLocationDetails(sale.warehouse);
const getCustomerName = (sale) => sale.customer_name || sale.customer?.name || 'Розничный покупатель';
const getCustomerDetails = (sale) => sale.customer_address || getLocationDetails(sale.customer);

const DriverDeliveriesPage = () => {
  const [notes, setNotes] = useState({});
  const { data, isLoading, error } = useGetMySaleDeliveriesQuery();
  const [startSaleDelivery, { isLoading: isStarting }] = useStartSaleDeliveryMutation();
  const [markSaleDelivered, { isLoading: isMarkingDelivered }] = useMarkSaleDeliveredMutation();
  const deliveries = toList(data);

  const setNote = (id, value) => {
    setNotes((prev) => ({ ...prev, [id]: value }));
  };

  const handleStart = async (delivery) => {
    try {
      await startSaleDelivery({ id: delivery.id, note: notes[delivery.id] || '' }).unwrap();
      message.success('Заказ принят водителем');
      setNote(delivery.id, '');
    } catch (err) {
      console.error('Start sale delivery error:', err);
      message.error('Не удалось принять заказ');
    }
  };

  const handleDelivered = async (delivery) => {
    try {
      await markSaleDelivered({ id: delivery.id, note: notes[delivery.id] || '' }).unwrap();
      message.success('Заказ доставлен');
      setNote(delivery.id, '');
    } catch (err) {
      console.error('Mark sale delivered error:', err);
      message.error('Не удалось завершить доставку');
    }
  };

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке заказов водителя');
    }
  }, [error]);

  return (
    <div className={styles.container}>
      <div className={styles.cargoHero}>
        <div>
          <div className={styles.titleSection}>
            <Truck className={styles.icon} />
            <h1 className={styles.title}>Заказы водителя</h1>
          </div>
          <p className={styles.cargoSubtitle}>
            Водитель может принять заказ, отметить выезд и подтвердить доставку клиенту.
          </p>
        </div>
        <div className={styles.cargoSummary}>
          <span>{deliveries.length}</span>
          <small>активных заказов</small>
        </div>
      </div>

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '50px' }}>
          <Spin size="large" />
        </div>
      ) : deliveries.length === 0 ? (
        <Card>
          <CardContent>
            <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
              Для водителя пока нет заказов
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className={styles.cargoGrid}>
          {deliveries.map((delivery) => (
            <Card key={delivery.id} className={styles.cargoCard}>
              <CardContent>
                <div className={styles.cargoCardBody}>
                  <div className={styles.cargoCardHeader}>
                    <div>
                      <span className={`${styles.directionBadge} ${styles.directionOutbound}`}>
                        Доставка клиенту
                      </span>
                      <span className={styles.cargoLabel}>Заказ</span>
                      <strong className={styles.number}>{delivery.number}</strong>
                    </div>
                    <span className={`${styles.statusBadge} ${getStatusClass(styles, delivery.status)}`}>
                      {getStatusLabel(delivery.status)}
                    </span>
                  </div>

                  <div className={styles.carrierPanel}>
                    <div className={styles.cargoIconBox}>
                      <UserRound size={18} />
                    </div>
                    <div>
                      <span className={styles.cargoLabel}>Клиент</span>
                      <strong>{getCustomerName(delivery)}</strong>
                    </div>
                  </div>

                  <div className={styles.routePanel}>
                    <div className={styles.routePoint}>
                      <div className={styles.routeIcon}>
                        <Warehouse size={18} />
                      </div>
                      <div>
                        <span className={styles.cargoLabel}>Откуда забрать</span>
                        <strong>{getWarehouseName(delivery)}</strong>
                        <small>{getWarehouseDetails(delivery) || 'Адрес склада не указан'}</small>
                      </div>
                    </div>

                    <div className={styles.routeDivider}>
                      <span />
                      <ArrowRight size={18} />
                      <span />
                    </div>

                    <div className={styles.routePoint}>
                      <div className={styles.routeIcon}>
                        <MapPin size={18} />
                      </div>
                      <div>
                        <span className={styles.cargoLabel}>Куда доставить</span>
                        <strong>{getCustomerName(delivery)}</strong>
                        <small>{getCustomerDetails(delivery) || 'Адрес клиента не указан'}</small>
                      </div>
                    </div>
                  </div>

                  <div className={styles.cargoFacts}>
                    <div>
                      <CalendarDays size={16} />
                      <span>{new Date(delivery.date).toLocaleDateString('ru-RU')}</span>
                    </div>
                    <div>
                      <ClipboardList size={16} />
                      <span>{Number(delivery.total_amount || 0).toLocaleString('ru-RU')} KGS</span>
                    </div>
                    <div>
                      <Route size={16} />
                      <span>{delivery.note || 'Без комментария'}</span>
                    </div>
                  </div>

                  <textarea
                    className={styles.workflowNote}
                    placeholder="Комментарий водителя"
                    value={notes[delivery.id] || ''}
                    onChange={(event) => setNote(delivery.id, event.target.value)}
                  />

                  <div className={styles.cargoActions}>
                    {delivery.status === 'assigned' && (
                      <Button loading={isStarting} onClick={() => handleStart(delivery)}>
                        <Navigation size={16} />
                        Принять заказ
                      </Button>
                    )}
                    {delivery.status === 'in_transit' && (
                      <Button loading={isMarkingDelivered} onClick={() => handleDelivered(delivery)}>
                        <MapPin size={16} />
                        Доставлено
                      </Button>
                    )}
                    {!['assigned', 'in_transit'].includes(delivery.status) && (
                      <span className={styles.cargoDone}>Ожидает следующего этапа</span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default DriverDeliveriesPage;
