import { useEffect, useState } from 'react';
import { Spin, message } from 'antd';
import { ClipboardCheck, PackageCheck } from 'lucide-react';
import { Button, Card, CardContent, Input } from '@/components/ui';
import {
  useGetPurchasesReadyForReceivingQuery,
  useReceivePurchaseMutation,
} from '@/api/purchaseApi';
import { getRows } from '@/utils/apiList';
import {
  getPurchaseDeliveryDriverName,
  getPurchaseStatusClass,
  getPurchaseStatusLabel,
  getPurchaseSupplierName,
  getPurchaseWarehouseName,
} from './purchaseWorkflow';
import styles from './PurchaseListPage.module.scss';

const getPurchaseItems = (purchase) => (Array.isArray(purchase?.items) ? purchase.items : []);

const getItemName = (item, index) =>
  item.product_name || item.product?.name || item.name || `Товар #${index + 1}`;

const getItemUnit = (item) => item.unit_display || item.unit || 'ед.';

const getAcceptedInputValue = (drafts, purchaseId, item) =>
  drafts[purchaseId]?.[item.id] ?? String(item.accepted_quantity ?? item.quantity ?? '0');

const getReturnedDisplayValue = (acceptedQuantity, item) => {
  const ordered = Number(item.quantity || 0);
  const accepted = Number(acceptedQuantity || 0);
  return Math.max(ordered - accepted, 0).toFixed(2);
};

const WarehouseReceivingPage = () => {
  const [notes, setNotes] = useState({});
  const [acceptedDrafts, setAcceptedDrafts] = useState({});
  const { data, isLoading, error } = useGetPurchasesReadyForReceivingQuery({
    page_size: 50,
  });
  const [receivePurchase, { isLoading: isReceiving }] = useReceivePurchaseMutation();
  const purchases = getRows(data);

  const setNote = (id, value) => {
    setNotes((prev) => ({ ...prev, [id]: value }));
  };

  const setAcceptedQuantity = (purchaseId, itemId, value) => {
    setAcceptedDrafts((prev) => ({
      ...prev,
      [purchaseId]: {
        ...prev[purchaseId],
        [itemId]: value,
      },
    }));
  };

  const buildReceiveItemsPayload = (purchase) =>
    getPurchaseItems(purchase)
      .filter((item) => item?.id)
      .map((item) => ({
        item_id: item.id,
        accepted_quantity: String(
          acceptedDrafts[purchase.id]?.[item.id] ?? item.accepted_quantity ?? item.quantity ?? '0'
        ),
      }));

  const handleReceive = async (purchase) => {
    try {
      await receivePurchase({
        id: purchase.id,
        note: notes[purchase.id] || 'Приняли на склад',
        items: buildReceiveItemsPayload(purchase),
      }).unwrap();
      message.success('Закупка принята на склад');
      setNote(purchase.id, '');
      setAcceptedDrafts((prev) => {
        const next = { ...prev };
        delete next[purchase.id];
        return next;
      });
    } catch (receiveError) {
      console.error('Receive purchase error:', receiveError);
      if (receiveError?.data && typeof receiveError.data === 'object' && !receiveError.data.detail) {
        Object.entries(receiveError.data).forEach(([field, value]) => {
          message.error(`${field}: ${Array.isArray(value) ? value[0] : value}`);
        });
        return;
      }

      message.error(receiveError?.data?.detail || 'Не удалось принять закупку');
    }
  };

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке закупок для приемки');
    }
  }, [error]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <PackageCheck className={styles.icon} />
          <h1 className={styles.title}>Очередь на приемку</h1>
        </div>
      </div>

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '50px' }}>
          <Spin size="large" />
        </div>
      ) : purchases.length === 0 ? (
        <Card>
          <CardContent>
            <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
              Нет закупок, готовых к приемке
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className={styles.workflowGrid}>
          {purchases.map((purchase) => (
            <Card key={purchase.id} className={styles.workflowCard}>
              <CardContent>
                <div className={styles.workflowCard}>
                  <div className={styles.header}>
                    <strong className={styles.number}>{purchase.number}</strong>
                    <span
                      className={`${styles.statusBadge} ${getPurchaseStatusClass(styles, purchase.status)}`}
                    >
                      {purchase.status_display || getPurchaseStatusLabel(purchase.status)}
                    </span>
                  </div>
                  <div className={styles.workflowMeta}>
                    <span>Поставщик: {getPurchaseSupplierName(purchase)}</span>
                    <span>Склад: {getPurchaseWarehouseName(purchase)}</span>
                    <span>Водитель: {getPurchaseDeliveryDriverName(purchase)}</span>
                    <span>Сумма: {Number(purchase.total_amount || 0).toLocaleString('ru-RU')} сом</span>
                    <span>
                      Прибыл:{' '}
                      {purchase.arrived_at ? new Date(purchase.arrived_at).toLocaleString('ru-RU') : '-'}
                    </span>
                  </div>

                  <div className={styles.itemEditorList}>
                    {getPurchaseItems(purchase).length > 0 ? (
                      getPurchaseItems(purchase).map((item, index) => {
                        const acceptedValue = getAcceptedInputValue(acceptedDrafts, purchase.id, item);

                        return (
                          <div key={item.id || `${purchase.id}-${index}`} className={styles.itemEditorRow}>
                            <div className={styles.itemEditorMain}>
                              <strong>{getItemName(item, index)}</strong>
                              <span>
                                Заказано: {item.quantity || 0} {getItemUnit(item)}
                              </span>
                              <span>
                                Возврат поставщику:{' '}
                                {getReturnedDisplayValue(acceptedValue, item)} {getItemUnit(item)}
                              </span>
                            </div>
                            <label className={styles.itemEditorField}>
                              <span>Принять на склад</span>
                              <input
                                type="number"
                                min="0"
                                max={item.quantity || undefined}
                                step="0.01"
                                value={acceptedValue}
                                onChange={(event) =>
                                  setAcceptedQuantity(purchase.id, item.id, event.target.value)
                                }
                              />
                            </label>
                          </div>
                        );
                      })
                    ) : (
                      <div className={styles.empty}>Позиции закупки не найдены</div>
                    )}
                  </div>

                  <Input.TextArea
                    className={styles.workflowNote}
                    label="Комментарий по приемке"
                    placeholder="Комментарий по приемке"
                    value={notes[purchase.id] || ''}
                    onChange={(event) => setNote(purchase.id, event.target.value)}
                    rows={3}
                  />
                  <div className={styles.actions}>
                    <Button
                      loading={isReceiving}
                      onClick={() => handleReceive(purchase)}
                      disabled={purchase.status !== 'arrived'}
                    >
                      <ClipboardCheck size={16} />
                      Принять на склад
                    </Button>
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

export default WarehouseReceivingPage;
