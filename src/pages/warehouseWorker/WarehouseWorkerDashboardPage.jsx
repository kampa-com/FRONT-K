import { useEffect, useMemo, useState } from 'react';
import { Button, Card, CardContent } from '@/components/ui';
import { ClipboardCheck, PackageCheck, Truck, Warehouse } from 'lucide-react';
import { Spin, message } from 'antd';
import {
  useGetSalesQuery,
  useGetSalesWarehouseQueueQuery,
  useMarkSalePaidMutation,
  useUnloadSaleMutation,
} from '@/api/saleApi';
import {
  useGetPurchasesReadyForReceivingQuery,
  useGetWarehouseWorkerDashboardQuery,
  useGetWarehouseWorkerReceiptsQuery,
  useReceivePurchaseMutation,
} from '@/api/purchaseApi';
import {
  getPurchaseStatusLabel,
  getPurchaseSupplierName,
  getPurchaseWarehouseName,
  toList,
} from '@/pages/purchases/purchaseWorkflow';
import styles from './WarehouseWorkerDashboardPage.module.scss';

const getPurchaseItems = (purchase) => (Array.isArray(purchase.items) ? purchase.items : []);
const formatAmount = (value) => `${Number(value || 0).toLocaleString('ru-RU')} KGS`;
const formatDate = (value) => (value ? new Date(value).toLocaleDateString('ru-RU') : '-');
const normalizeCount = (value, fallback = 0) => {
  if (Array.isArray(value)) {
    return value.length;
  }

  if (value && typeof value === 'object') {
    return 1;
  }

  return value ?? fallback;
};

const normalizeAmount = (value, fallback = 0) => {
  if (value && typeof value === 'object') {
    return Number(value.total_amount || fallback);
  }

  return value ?? fallback;
};

const getItemLabel = (item, index) =>
  item.product_name || item.product?.name || item.name || `Товар #${item.product || index + 1}`;

const WarehouseWorkerDashboardPage = () => {
  const [notes, setNotes] = useState({});
  const { data: dashboardData, error: dashboardError } = useGetWarehouseWorkerDashboardQuery();
  const { data: receiptsData, isLoading: isLoadingReceipts, error: receiptsError } = useGetWarehouseWorkerReceiptsQuery();
  const { data: queueData, isLoading: isLoadingQueue, error: queueError } = useGetPurchasesReadyForReceivingQuery();
  const {
    data: saleQueueData,
    isLoading: isLoadingSaleQueue,
    error: saleQueueError,
  } = useGetSalesWarehouseQueueQuery();
  const {
    data: pickupSalesData,
    isLoading: isLoadingPickupSales,
    error: pickupSalesError,
  } = useGetSalesQuery({ status: 'delivered', delivery_responsible_type: 'pickup' });
  const [receivePurchase, { isLoading: isReceiving }] = useReceivePurchaseMutation();
  const [unloadSale, { isLoading: isUnloadingSale }] = useUnloadSaleMutation();
  const [markSalePaid, { isLoading: isMarkingSalePaid }] = useMarkSalePaidMutation();

  const queue = toList(queueData);
  const receipts = toList(receiptsData);
  const saleQueue = toList(saleQueueData);
  const pickupSales = toList(pickupSalesData).filter(
    (sale) => sale.status === 'delivered' && sale.delivery_responsible_type === 'pickup'
  );

  const summary = useMemo(
    () => ({
      ready:
        normalizeCount(
          dashboardData?.ready_for_receiving ??
            dashboardData?.ready_count ??
            dashboardData?.pending_receipts,
          queue.length
        ),
      received:
        normalizeCount(dashboardData?.received_count ?? dashboardData?.receipts_count, receipts.length),
      totalAmount:
        normalizeAmount(
          dashboardData?.total_received_amount,
          receipts.reduce((sum, receipt) => sum + Number(receipt.total_amount || 0), 0)
        ),
    }),
    [dashboardData, queue.length, receipts]
  );

  useEffect(() => {
    if (queueError || dashboardError || receiptsError || saleQueueError || pickupSalesError) {
      message.error('Ошибка при загрузке кабинета кладовщика');
    }
  }, [queueError, dashboardError, receiptsError, saleQueueError, pickupSalesError]);

  const setNote = (id, value) => {
    setNotes((prev) => ({ ...prev, [id]: value }));
  };

  const handleReceive = async (purchase) => {
    try {
      await receivePurchase({ id: purchase.id, note: notes[purchase.id] || 'Товар принят полностью' }).unwrap();
      message.success('Закупка принята на склад');
      setNote(purchase.id, '');
    } catch (error) {
      console.error('Receive purchase error:', error);
      if (error?.data) {
        Object.entries(error.data).forEach(([field, errors]) => {
          message.error(`${field}: ${Array.isArray(errors) ? errors[0] : errors}`);
        });
      } else {
        message.error('Не удалось принять закупку');
      }
    }
  };

  const handleUnloadSale = async (sale) => {
    try {
      await unloadSale({ id: sale.id, note: notes[`sale-${sale.id}`] || '' }).unwrap();
      message.success('Продажа выгружена со склада');
      setNote(`sale-${sale.id}`, '');
    } catch (error) {
      console.error('Unload sale error:', error);
      message.error(error?.data?.detail || 'Не удалось выгрузить продажу');
    }
  };

  const handleMarkSalePaid = async (sale) => {
    try {
      await markSalePaid({ id: sale.id }).unwrap();
      message.success('Оплата отправлена на проверку');
    } catch (error) {
      console.error('Mark sale paid error:', error);
      message.error(error?.data?.detail || 'Не удалось отметить оплату');
    }
  };

  const isLoading = isLoadingQueue || isLoadingReceipts || isLoadingSaleQueue || isLoadingPickupSales;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <Warehouse className={styles.icon} />
          <h1 className={styles.title}>Кабинет кладовщика</h1>
        </div>
      </div>

      <div className={styles.summaryGrid}>
        <Card>
          <CardContent>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>В очереди приемки</span>
              <span className={styles.summaryValue}>{summary.ready}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Принято закупок</span>
              <span className={styles.summaryValue}>{summary.received}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Сумма приемок</span>
              <span className={styles.summaryValue}>{formatAmount(summary.totalAmount)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '50px' }}>
          <Spin size="large" />
        </div>
      ) : (
        <div className={styles.grid}>
          <Card>
            <CardContent>
              <h2 className={styles.sectionTitle}>Очередь приемки</h2>
              {queue.length === 0 ? (
                <div className={styles.empty}>Нет закупок, готовых к приемке</div>
              ) : (
                <div className={styles.cardList}>
                  {queue.map((purchase) => (
                    <div key={purchase.id} className={styles.taskCard}>
                      <div className={styles.taskHeader}>
                        <div>
                          <div className={styles.number}>{purchase.number}</div>
                          <div className={styles.muted}>{formatDate(purchase.date)}</div>
                        </div>
                        <span className={styles.statusBadge}>{getPurchaseStatusLabel(purchase.status)}</span>
                      </div>
                      <div className={styles.meta}>
                        <span>Поставщик: {getPurchaseSupplierName(purchase)}</span>
                        <span>Склад: {getPurchaseWarehouseName(purchase)}</span>
                        <span>Сумма: {formatAmount(purchase.total_amount)}</span>
                      </div>
                      <div className={styles.items}>
                        {getPurchaseItems(purchase).length > 0 ? (
                          getPurchaseItems(purchase).map((item, index) => (
                            <span key={item.id || `${purchase.id}-${index}`} className={styles.itemPill}>
                              {getItemLabel(item, index)}: {item.quantity}
                            </span>
                          ))
                        ) : (
                          <span className={styles.itemPill}>Позиции не указаны</span>
                        )}
                      </div>
                      <textarea
                        className={styles.note}
                        placeholder="Комментарий по приемке"
                        value={notes[purchase.id] || ''}
                        onChange={(event) => setNote(purchase.id, event.target.value)}
                      />
                      <div className={styles.actions}>
                        <Button
                          loading={isReceiving}
                          disabled={purchase.status !== 'arrived'}
                          onClick={() => handleReceive(purchase)}
                        >
                          <ClipboardCheck size={16} />
                          Принять на склад
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <div className={styles.titleSection}>
                <Truck size={20} className={styles.icon} />
                <h2 className={styles.sectionTitle}>Выгрузка продаж</h2>
              </div>
              {saleQueue.length === 0 ? (
                <div className={styles.empty}>Нет продаж на выгрузку</div>
              ) : (
                <div className={styles.cardList}>
                  {saleQueue.map((sale) => (
                    <div key={sale.id} className={styles.taskCard}>
                      <div className={styles.taskHeader}>
                        <div>
                          <div className={styles.number}>{sale.number}</div>
                          <div className={styles.muted}>{formatDate(sale.date)}</div>
                        </div>
                        <span className={styles.statusBadge}>{sale.status_display || sale.status}</span>
                      </div>
                      <div className={styles.meta}>
                        <span>Клиент: {sale.customer_name || '-'}</span>
                        <span>Склад: {sale.warehouse_name || '-'}</span>
                        <span>
                          Доставка:{' '}
                          {sale.delivery_responsible_type === 'pickup'
                            ? 'Самовывоз'
                            : sale.assigned_agent_name || sale.assigned_driver_name || '-'}
                        </span>
                        <span>Сумма: {formatAmount(sale.total_amount)}</span>
                      </div>
                      <textarea
                        className={styles.note}
                        placeholder="Комментарий по выгрузке"
                        value={notes[`sale-${sale.id}`] || ''}
                        onChange={(event) => setNote(`sale-${sale.id}`, event.target.value)}
                      />
                      <div className={styles.actions}>
                        <Button loading={isUnloadingSale} onClick={() => handleUnloadSale(sale)}>
                          <PackageCheck size={16} />
                          Выгрузить
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <h2 className={styles.sectionTitle}>Самовывоз: оплата</h2>
              {pickupSales.length === 0 ? (
                <div className={styles.empty}>Нет самовывозов, ожидающих отметки оплаты</div>
              ) : (
                <div className={styles.cardList}>
                  {pickupSales.map((sale) => (
                    <div key={sale.id} className={styles.taskCard}>
                      <div className={styles.taskHeader}>
                        <div>
                          <div className={styles.number}>{sale.number}</div>
                          <div className={styles.muted}>
                            {sale.customer_name || '-'} · {formatDate(sale.date)}
                          </div>
                        </div>
                        <strong>{formatAmount(sale.total_amount)}</strong>
                      </div>
                      <div className={styles.meta}>
                        <span>Статус: {sale.status_display || sale.status}</span>
                        <span>Доставка: самовывоз</span>
                      </div>
                      <div className={styles.actions}>
                        <Button loading={isMarkingSalePaid} onClick={() => handleMarkSalePaid(sale)}>
                          <ClipboardCheck size={16} />
                          Оплачено
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <div className={styles.titleSection}>
                <PackageCheck size={20} className={styles.icon} />
                <h2 className={styles.sectionTitle}>Последние приемки</h2>
              </div>
              {receipts.length === 0 ? (
                <div className={styles.empty}>История приемок пока пуста</div>
              ) : (
                <div className={styles.cardList}>
                  {receipts.slice(0, 8).map((receipt) => (
                    <div key={receipt.id} className={styles.taskCard}>
                      <div className={styles.taskHeader}>
                        <div>
                          <div className={styles.number}>{receipt.number}</div>
                          <div className={styles.muted}>{formatDate(receipt.received_at || receipt.date)}</div>
                        </div>
                        <strong>{formatAmount(receipt.total_amount)}</strong>
                      </div>
                      <div className={styles.meta}>
                        <span>Поставщик: {getPurchaseSupplierName(receipt)}</span>
                        <span>Склад: {getPurchaseWarehouseName(receipt)}</span>
                        <span>Статус: {receipt.status_display || getPurchaseStatusLabel(receipt.status)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default WarehouseWorkerDashboardPage;
