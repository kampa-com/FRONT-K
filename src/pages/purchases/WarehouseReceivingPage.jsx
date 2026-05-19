import { useEffect, useState } from 'react';
import { Button, Card, CardContent } from '@/components/ui';
import { ClipboardCheck, PackageCheck } from 'lucide-react';
import { Spin, message } from 'antd';
import {
  useGetPurchasesReadyForReceivingQuery,
  useReceivePurchaseMutation,
} from '@/api/purchaseApi';
import {
  getPurchaseStatusClass,
  getPurchaseStatusLabel,
  getPurchaseSupplierName,
  getPurchaseWarehouseName,
  toList,
} from './purchaseWorkflow';
import styles from './PurchaseListPage.module.scss';

const getPurchaseItems = (purchase) => (Array.isArray(purchase.items) ? purchase.items : []);

const getItemLabel = (item, index) =>
  item.product_name || item.product?.name || item.name || `Товар #${item.product || index + 1}`;

const WarehouseReceivingPage = () => {
  const [notes, setNotes] = useState({});
  const { data, isLoading, error } = useGetPurchasesReadyForReceivingQuery();
  const [receivePurchase, { isLoading: isReceiving }] = useReceivePurchaseMutation();
  const purchases = toList(data);

  const setNote = (id, value) => {
    setNotes((prev) => ({ ...prev, [id]: value }));
  };

  const handleReceive = async (purchase) => {
    try {
      await receivePurchase({ id: purchase.id, note: notes[purchase.id] || 'Принято на склад' }).unwrap();
      message.success('Товар принят на склад');
      setNote(purchase.id, '');
    } catch (err) {
      console.error('Receive purchase error:', err);
      message.error('Не удалось принять закупку');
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
                      {getPurchaseStatusLabel(purchase.status)}
                    </span>
                  </div>
                  <div className={styles.workflowMeta}>
                    <span>Поставщик: {getPurchaseSupplierName(purchase)}</span>
                    <span>Склад: {getPurchaseWarehouseName(purchase)}</span>
                    <span>Дата: {new Date(purchase.date).toLocaleDateString('ru-RU')}</span>
                    <span>Сумма: {Number(purchase.total_amount || 0).toLocaleString('ru-RU')} KGS</span>
                  </div>
                  <div className={styles.workflowMeta}>
                    {getPurchaseItems(purchase).length > 0 ? (
                      getPurchaseItems(purchase).map((item, index) => (
                        <span key={item.id || `${purchase.id}-${index}`}>
                          {getItemLabel(item, index)}: {item.quantity}
                          {item.unit_display ? ` ${item.unit_display}` : ''}
                        </span>
                      ))
                    ) : (
                      <span>Позиции не указаны</span>
                    )}
                  </div>
                  <textarea
                    className={styles.workflowNote}
                    placeholder="Комментарий по приемке"
                    value={notes[purchase.id] || ''}
                    onChange={(event) => setNote(purchase.id, event.target.value)}
                  />
                  <div className={styles.actions}>
                    <Button
                      loading={isReceiving}
                      onClick={() => handleReceive(purchase)}
                      disabled={purchase.status !== 'arrived'}
                    >
                      <ClipboardCheck size={16} />
                      {purchase.status === 'received' ? 'Принято' : 'Принять на склад'}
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
