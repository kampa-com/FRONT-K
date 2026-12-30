import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal, Spin, message } from 'antd';
import { ClipboardCheck, Eye, PackageCheck, RotateCcw } from 'lucide-react';
import { Button, Card, CardContent, Input } from '@/components/ui';
import {
  useGetPurchasesReadyForReceivingQuery,
  useReceivePurchaseMutation,
} from '@/api/purchaseApi';
import { ROUTES } from '@/constants';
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
const toQty = (value) => Number(value || 0).toFixed(2);

const normalizeQty = (value) => {
  const numeric = Number(value || 0);
  return Number.isInteger(numeric) ? String(numeric) : numeric.toFixed(2);
};

const getItemPackageMeta = (item) => {
  if (!item?.package_name || !item?.package_quantity) {
    return null;
  }

  const packageQuantity = Number(item.package_quantity || 0);
  const baseQuantity = Number(item.quantity || 0);

  if (packageQuantity <= 0 || baseQuantity <= 0) {
    return null;
  }

  return {
    packageName: item.package_name,
    unitsPerPackage: baseQuantity / packageQuantity,
  };
};

const formatQuantityWithBoxes = (value, item) => {
  const quantity = Number(value || 0);
  const baseText = `${toQty(quantity)} ${getItemUnit(item)}`;
  const packageMeta = getItemPackageMeta(item);

  if (!packageMeta || packageMeta.unitsPerPackage <= 0) {
    return baseText;
  }

  const packageCount = quantity / packageMeta.unitsPerPackage;
  return `${baseText} (${normalizeQty(packageCount)} ${packageMeta.packageName})`;
};

const buildInitialAcceptedMap = (purchase) =>
  getPurchaseItems(purchase).reduce((acc, item) => {
    if (!item?.id) {
      return acc;
    }

    acc[item.id] = String(item.accepted_quantity ?? item.quantity ?? '0');
    return acc;
  }, {});

const showReceiveErrors = (error, fallback) => {
  if (error?.data && typeof error.data === 'object' && !Array.isArray(error.data)) {
    if (error.data.detail) {
      message.error(error.data.detail);
      return;
    }

    Object.entries(error.data).forEach(([field, value]) => {
      message.error(`${field}: ${Array.isArray(value) ? value[0] : value}`);
    });
    return;
  }

  message.error(error?.data || fallback);
};

const WarehouseReceivingPage = () => {
  const navigate = useNavigate();
  const [partialPurchase, setPartialPurchase] = useState(null);
  const [partialNote, setPartialNote] = useState('Приняли не всё');
  const [acceptedDrafts, setAcceptedDrafts] = useState({});
  const { data, isLoading, error } = useGetPurchasesReadyForReceivingQuery({
    page_size: 50,
  });
  const [receivePurchase, { isLoading: isReceiving }] = useReceivePurchaseMutation();
  const purchases = getRows(data);

  const partialItems = useMemo(
    () => (partialPurchase ? getPurchaseItems(partialPurchase) : []),
    [partialPurchase]
  );

  const openPartialModal = (purchase) => {
    setPartialPurchase(purchase);
    setPartialNote('Приняли не всё');
    setAcceptedDrafts(buildInitialAcceptedMap(purchase));
  };

  const closePartialModal = () => {
    setPartialPurchase(null);
    setPartialNote('Приняли не всё');
    setAcceptedDrafts({});
  };

  const setAcceptedQuantity = (itemId, value) => {
    setAcceptedDrafts((prev) => ({
      ...prev,
      [itemId]: value,
    }));
  };

  const buildPartialItemsPayload = () =>
    partialItems
      .filter((item) => item?.id)
      .map((item) => ({
        item_id: item.id,
        accepted_quantity: String(acceptedDrafts[item.id] ?? item.accepted_quantity ?? item.quantity ?? '0'),
      }));

  const hasReturnedPositions = (purchase, acceptedMap) =>
    getPurchaseItems(purchase).some((item) => {
      const ordered = Number(item.quantity || 0);
      const accepted = Number(acceptedMap[item.id] ?? item.accepted_quantity ?? item.quantity ?? 0);
      return accepted < ordered;
    });

  const handleFullReceive = async (purchase) => {
    try {
      await receivePurchase({
        id: purchase.id,
        note: 'Принято полностью',
      }).unwrap();
      message.success('Закупка принята на склад');
    } catch (receiveError) {
      console.error('Receive purchase error:', receiveError);
      showReceiveErrors(receiveError, 'Не удалось принять закупку');
    }
  };

  const handlePartialReceive = async () => {
    if (!partialPurchase) {
      return;
    }

    try {
      await receivePurchase({
        id: partialPurchase.id,
        note: partialNote || 'Приняли не всё',
        items: buildPartialItemsPayload(),
      }).unwrap();

      message.success('Закупка принята на склад');

      if (hasReturnedPositions(partialPurchase, acceptedDrafts)) {
        message.success('Создан черновик возврата поставщику');
      }

      closePartialModal();
    } catch (receiveError) {
      console.error('Partial receive purchase error:', receiveError);
      showReceiveErrors(receiveError, 'Не удалось принять закупку');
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
        <div style={{ textAlign: 'center', padding: 'var(--space-state)' }}>
          <Spin size="large" />
        </div>
      ) : purchases.length === 0 ? (
        <Card>
          <CardContent>
            <div style={{ textAlign: 'center', padding: 'var(--space-state)', color: 'var(--text-muted)' }}>
              Нет закупок, готовых к приемке
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Номер</th>
                  <th>Дата</th>
                  <th>Поставщик</th>
                  <th>Склад</th>
                  <th>Статус</th>
                  <th>Водитель</th>
                  <th>Позиции</th>
                  <th>Сумма</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {purchases.map((purchase) => (
                  <tr key={purchase.id}>
                    <td className={styles.number}>{purchase.number}</td>
                    <td>{purchase.date ? new Date(purchase.date).toLocaleDateString('ru-RU') : '-'}</td>
                    <td>{purchase.supplier_name || getPurchaseSupplierName(purchase)}</td>
                    <td>{purchase.warehouse_name || getPurchaseWarehouseName(purchase)}</td>
                    <td>
                      <span
                        className={`${styles.statusBadge} ${getPurchaseStatusClass(styles, purchase.status)}`}
                      >
                        {purchase.status_display || getPurchaseStatusLabel(purchase.status)}
                      </span>
                      <div style={{ color: 'var(--text-muted)', fontSize: '12px', marginTop: '4px' }}>
                        {purchase.status || '-'}
                      </div>
                    </td>
                    <td>{purchase.delivery_driver_name || getPurchaseDeliveryDriverName(purchase)}</td>
                    <td>
                      {getPurchaseItems(purchase).length}
                      {getPurchaseItems(purchase).length > 0 ? (
                        <div style={{ color: 'var(--text-muted)', fontSize: '12px', marginTop: '4px' }}>
                          {getPurchaseItems(purchase)
                            .slice(0, 2)
                            .map((item, index) => getItemName(item, index))
                            .join(', ')}
                          {getPurchaseItems(purchase).length > 2 ? '...' : ''}
                        </div>
                      ) : null}
                    </td>
                    <td className={styles.total}>
                      {Number(purchase.total_amount || 0).toLocaleString('ru-RU')} сом
                    </td>
                    <td>
                      <div className={styles.actions}>
                        <Button
                          size="sm"
                          loading={isReceiving}
                          onClick={() => handleFullReceive(purchase)}
                        >
                          <ClipboardCheck size={16} />
                          Принять
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openPartialModal(purchase)}
                        >
                          <RotateCcw size={16} />
                          Частично принять
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            navigate(`${ROUTES.PURCHASE_RECEIVING_VIEW}/${purchase.id}`, {
                              state: { from: ROUTES.PURCHASE_RECEIVING },
                            })
                          }
                        >
                          <Eye size={16} />
                          Открыть детали
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        title={partialPurchase ? `Частичная приемка ${partialPurchase.number}` : 'Частичная приемка'}
        open={Boolean(partialPurchase)}
        onCancel={closePartialModal}
        onOk={handlePartialReceive}
        okText="Принять на склад"
        cancelText="Отмена"
        confirmLoading={isReceiving}
        width={760}
      >
        {partialPurchase ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: '14px' }}>
              Всё, что не будет принято, автоматически уйдет в черновик возврата поставщику.
            </div>

            <div className={styles.itemEditorList}>
              {partialItems.map((item, index) => (
                <div key={item.id || `${partialPurchase.id}-${index}`} className={styles.itemEditorRow}>
                  <div className={styles.itemEditorMain}>
                    <strong>{getItemName(item, index)}</strong>
                    <span>
                      Заказано: {toQty(item.quantity)} {getItemUnit(item)}
                    </span>
                    <span>
                      Возврат поставщику:{' '}
                      {formatQuantityWithBoxes(
                        Math.max(Number(item.quantity || 0) - Number(acceptedDrafts[item.id] || 0), 0),
                        item
                      )}
                    </span>
                  </div>
                  <label className={styles.itemEditorField}>
                    <span>Принято</span>
                    <input
                      type="number"
                      min="0"
                      max={item.quantity || undefined}
                      step="0.01"
                      value={acceptedDrafts[item.id] ?? String(item.quantity ?? '0')}
                      onChange={(event) => setAcceptedQuantity(item.id, event.target.value)}
                    />
                  </label>
                </div>
              ))}
            </div>

            <Input.TextArea
              label="Комментарий"
              placeholder="Комментарий по приемке"
              value={partialNote}
              onChange={(event) => setPartialNote(event.target.value)}
              rows={3}
            />

            <div>
              <Button
                variant="outline"
                htmlType="button"
                onClick={() => navigate(ROUTES.SUPPLIER_RETURNS)}
              >
                Открыть возвраты поставщику
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};

export default WarehouseReceivingPage;
