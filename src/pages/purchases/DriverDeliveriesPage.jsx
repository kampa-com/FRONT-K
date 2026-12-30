import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Pagination, Select, Spin, message } from 'antd';
import {
  CalendarDays,
  ClipboardList,
  MapPin,
  Navigation,
  Truck,
  UserRound,
  Warehouse,
} from 'lucide-react';
import { Button, Card, CardContent, Input } from '@/components/ui';
import {
  useArrivePurchaseDeliveryMutation,
  useGetMyPurchaseDeliveriesQuery,
  useStartPurchaseDeliveryMutation,
} from '@/api/purchaseApi';
import { selectCurrentUser } from '@/store/slices/authSlice';
import { getRows, getTotal } from '@/utils/apiList';
import { getPurchaseDeliveryDriverName } from './purchaseWorkflow';
import styles from './PurchaseListPage.module.scss';

const statusOptions = [
  { value: 'assigned', label: 'Назначен' },
  { value: 'in_transit', label: 'В пути' },
  { value: 'arrived', label: 'Прибыл' },
];

const deliveryTypeOptions = [
  { value: 'internal', label: 'Наши водители' },
  { value: 'supplier', label: 'Водитель поставщика' },
];

const DriverDeliveriesPage = () => {
  const currentUser = useSelector(selectCurrentUser);
  const isAdmin = ['super_admin', 'company_admin', 'manager'].includes(currentUser?.role);
  const [notes, setNotes] = useState({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [status, setStatus] = useState(undefined);
  const [deliveryType, setDeliveryType] = useState(undefined);

  const { data, isLoading, error } = useGetMyPurchaseDeliveriesQuery({
    page,
    page_size: pageSize,
    ...(status ? { status } : {}),
    ...(deliveryType ? { delivery_type: deliveryType } : {}),
  });
  const [startPurchaseDelivery, { isLoading: isStarting }] = useStartPurchaseDeliveryMutation();
  const [arrivePurchaseDelivery, { isLoading: isArriving }] = useArrivePurchaseDeliveryMutation();
  const deliveries = getRows(data);
  const totalDeliveries = getTotal(data);

  const setNote = (id, value) => {
    setNotes((prev) => ({ ...prev, [id]: value }));
  };

  const handleStart = async (delivery) => {
    try {
      await startPurchaseDelivery({
        id: delivery.id,
        note: notes[delivery.id] || 'Водитель выехал',
      }).unwrap();
      message.success('Доставка начата');
      setNote(delivery.id, '');
    } catch (startError) {
      console.error('Start purchase delivery error:', startError);
      message.error(startError?.data?.detail || 'Не удалось начать доставку');
    }
  };

  const handleArrive = async (delivery) => {
    try {
      await arrivePurchaseDelivery({
        id: delivery.id,
        note: notes[delivery.id] || 'Товар прибыл на склад',
      }).unwrap();
      message.success('Прибытие отмечено');
      setNote(delivery.id, '');
    } catch (arriveError) {
      console.error('Arrive purchase delivery error:', arriveError);
      message.error(arriveError?.data?.detail || 'Не удалось отметить прибытие');
    }
  };

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке доставок закупок');
    }
  }, [error]);

  return (
    <div className={styles.container}>
      <div className={styles.cargoHero}>
        <div>
          <div className={styles.titleSection}>
            <Truck className={styles.icon} />
            <h1 className={styles.title}>
              {isAdmin ? 'Доставки закупок' : 'Мои доставки закупок'}
            </h1>
          </div>
          <p className={styles.cargoSubtitle}>
            Отслеживание доставки закупок нашими водителями и водителями поставщика.
          </p>
        </div>
        <div className={styles.cargoSummary}>
          <span>{totalDeliveries}</span>
          <small>активных доставок</small>
        </div>
      </div>

      <Card>
        <CardContent>
          <div className={styles.filterBar}>
            <Select
              placeholder="Статус"
              value={status}
              allowClear
              options={statusOptions}
              onChange={(value) => {
                setPage(1);
                setStatus(value);
              }}
            />
            {isAdmin && (
              <Select
                placeholder="Тип доставки"
                value={deliveryType}
                allowClear
                options={deliveryTypeOptions}
                onChange={(value) => {
                  setPage(1);
                  setDeliveryType(value);
                }}
              />
            )}
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: 'var(--space-state)' }}>
          <Spin size="large" />
        </div>
      ) : deliveries.length === 0 ? (
        <Card>
          <CardContent>
            <div style={{ textAlign: 'center', padding: 'var(--space-state)', color: 'var(--text-muted)' }}>
              Доставок закупок пока нет
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className={styles.cargoGrid}>
            {deliveries.map((delivery) => (
              <Card key={delivery.id} className={styles.cargoCard}>
                <CardContent>
                  <div className={styles.cargoCardBody}>
                    <div className={styles.cargoCardHeader}>
                      <div>
                        <span className={styles.cargoLabel}>Закупка</span>
                        <strong className={styles.number}>{delivery.number}</strong>
                      </div>
                      <span className={`${styles.statusBadge} ${styles[getStatusKey(delivery.status)] || ''}`}>
                        {delivery.status_display || delivery.status}
                      </span>
                    </div>

                    <div className={styles.carrierPanel}>
                      <div className={styles.cargoIconBox}>
                        <UserRound size={18} />
                      </div>
                      <div>
                        <span className={styles.cargoLabel}>Водитель</span>
                        <strong>{getPurchaseDeliveryDriverName(delivery)}</strong>
                      </div>
                    </div>

                    <div className={styles.routePanel}>
                      <div className={styles.routePoint}>
                        <div className={styles.routeIcon}>
                          <UserRound size={18} />
                        </div>
                        <div>
                          <span className={styles.cargoLabel}>Поставщик</span>
                          <strong>{delivery.supplier_name || '-'}</strong>
                        </div>
                      </div>

                      <div className={styles.routeDivider}>
                        <span />
                        <Navigation size={18} />
                        <span />
                      </div>

                      <div className={styles.routePoint}>
                        <div className={styles.routeIcon}>
                          <Warehouse size={18} />
                        </div>
                        <div>
                          <span className={styles.cargoLabel}>Склад</span>
                          <strong>{delivery.warehouse_name || '-'}</strong>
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
                        <span>{Number(delivery.total_amount || 0).toLocaleString('ru-RU')} сом</span>
                      </div>
                      <div>
                        <MapPin size={16} />
                        <span>{delivery.arrived_at ? new Date(delivery.arrived_at).toLocaleString('ru-RU') : 'Еще не прибыл'}</span>
                      </div>
                    </div>

                    <Input.TextArea
                      className={styles.workflowNote}
                      label="Комментарий"
                      placeholder="Комментарий по доставке"
                      value={notes[delivery.id] || ''}
                      onChange={(event) => setNote(delivery.id, event.target.value)}
                      rows={3}
                    />

                    <div className={styles.cargoActions}>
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
                        <span className={styles.cargoDone}>Ожидает следующего этапа</span>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--space-md)' }}>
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
    </div>
  );
};

const getStatusKey = (status) => {
  switch (status) {
    case 'confirmed':
      return 'statusConfirmed';
    case 'assigned':
      return 'statusAssigned';
    case 'in_transit':
      return 'statusTransit';
    case 'arrived':
      return 'statusArrived';
    case 'received':
    case 'completed':
      return 'statusCompleted';
    case 'cancelled':
      return 'statusCancelled';
    default:
      return 'statusDraft';
  }
};

export default DriverDeliveriesPage;
