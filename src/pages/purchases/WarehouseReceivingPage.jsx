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

const WarehouseReceivingPage = () => {
  const [notes, setNotes] = useState({});
  const { data, isLoading, error } = useGetPurchasesReadyForReceivingQuery({
    page_size: 50,
  });
  const [receivePurchase, { isLoading: isReceiving }] = useReceivePurchaseMutation();
  const purchases = getRows(data);

  const setNote = (id, value) => {
    setNotes((prev) => ({ ...prev, [id]: value }));
  };

  const handleReceive = async (purchase) => {
    try {
      await receivePurchase({
        id: purchase.id,
        note: notes[purchase.id] || 'Принято на склад',
      }).unwrap();
      message.success('Товар принят на склад');
      setNote(purchase.id, '');
    } catch (receiveError) {
      console.error('Receive purchase error:', receiveError);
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
                    <span className={`${styles.statusBadge} ${getPurchaseStatusClass(styles, purchase.status)}`}>
                      {purchase.status_display || getPurchaseStatusLabel(purchase.status)}
                    </span>
                  </div>
                  <div className={styles.workflowMeta}>
                    <span>Поставщик: {getPurchaseSupplierName(purchase)}</span>
                    <span>Склад: {getPurchaseWarehouseName(purchase)}</span>
                    <span>Водитель: {getPurchaseDeliveryDriverName(purchase)}</span>
                    <span>Сумма: {Number(purchase.total_amount || 0).toLocaleString('ru-RU')} KGS</span>
                    <span>
                      Прибыл: {purchase.arrived_at ? new Date(purchase.arrived_at).toLocaleString('ru-RU') : '-'}
                    </span>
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
