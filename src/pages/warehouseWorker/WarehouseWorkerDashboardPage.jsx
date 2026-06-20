import { useEffect, useMemo, useState } from 'react';
import { Form, Input, Modal, Select, Spin, message } from 'antd';
import { ClipboardCheck, PackageCheck, Truck, Warehouse } from 'lucide-react';
import { Button, Card, CardContent } from '@/components/ui';
import {
  useGetSalesQuery,
  useGetSalesWarehouseQueueQuery,
  useUnloadSaleMutation,
} from '@/api/saleApi';
import {
  useGetPurchasesReadyForReceivingQuery,
  useGetWarehouseWorkerDashboardQuery,
  useGetWarehouseWorkerReceiptsQuery,
  useReceivePurchaseMutation,
} from '@/api/purchaseApi';
import {
  useAdjustStockMutation,
  useGetStocksQuery,
  useGetWarehousesQuery,
} from '@/api/warehouseApi';
import {
  getPurchaseStatusLabel,
  getPurchaseSupplierName,
  getPurchaseWarehouseName,
} from '@/pages/purchases/purchaseWorkflow';
import { getRows, getTotal } from '@/utils/apiList';
import { createStockMap, isLowStock, resolveStockFromMap } from '@/utils/productStock';
import MarkSalePaidModal from '@/pages/sales/MarkSalePaidModal';
import styles from './WarehouseWorkerDashboardPage.module.scss';

const getPurchaseItems = (purchase) => (Array.isArray(purchase.items) ? purchase.items : []);
const getSaleItems = (sale) => (Array.isArray(sale.items) ? sale.items : []);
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

const getItemUnitLabel = (item) => item.unit_display || item.unit || 'ед.';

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
  const baseText = `${normalizeQty(quantity)} ${getItemUnitLabel(item)}`;
  const packageMeta = getItemPackageMeta(item);

  if (!packageMeta || packageMeta.unitsPerPackage <= 0) {
    return baseText;
  }

  return `${baseText} (${normalizeQty(quantity / packageMeta.unitsPerPackage)} ${packageMeta.packageName})`;
};

const formatStockWithBoxes = (stock, item) => {
  if (stock === null || stock === undefined) {
    return '-';
  }

  return formatQuantityWithBoxes(stock, item);
};

const getAcceptedDraftValue = (drafts, purchaseId, item) =>
  drafts[purchaseId]?.[item.id] ?? String(item.accepted_quantity ?? item.quantity ?? '0');

const WarehouseWorkerDashboardPage = () => {
  const [notes, setNotes] = useState({});
  const [acceptedDrafts, setAcceptedDrafts] = useState({});
  const [selectedWarehouse, setSelectedWarehouse] = useState(undefined);
  const [adjustForm] = Form.useForm();
  const [adjustingStock, setAdjustingStock] = useState(null);
  const [paymentSale, setPaymentSale] = useState(null);
  const {
    data: dashboardData,
    error: dashboardError,
    refetch: refetchDashboard,
  } = useGetWarehouseWorkerDashboardQuery(
    selectedWarehouse ? { warehouse: selectedWarehouse } : undefined
  );
  const {
    data: receiptsData,
    isLoading: isLoadingReceipts,
    error: receiptsError,
  } = useGetWarehouseWorkerReceiptsQuery({
    page_size: 8,
    ...(selectedWarehouse ? { warehouse: selectedWarehouse } : {}),
  });
  const {
    data: queueData,
    isLoading: isLoadingQueue,
    error: queueError,
  } = useGetPurchasesReadyForReceivingQuery({ page_size: 8 });
  const {
    data: saleQueueData,
    isLoading: isLoadingSaleQueue,
    error: saleQueueError,
  } = useGetSalesWarehouseQueueQuery({ page_size: 8 });
  const {
    data: pickupSalesData,
    isLoading: isLoadingPickupSales,
    error: pickupSalesError,
  } = useGetSalesQuery({ status: 'delivered', delivery_responsible_type: 'pickup', page_size: 8 });
  const {
    data: stocksData,
    isLoading: isLoadingStocks,
    error: stocksError,
    refetch: refetchStocks,
  } = useGetStocksQuery({
    page_size: 20,
    ...(selectedWarehouse ? { warehouse: selectedWarehouse } : {}),
  });
  const { data: warehousesData, isLoading: isLoadingWarehouses } = useGetWarehousesQuery({
    page_size: 200,
  });
  const [receivePurchase, { isLoading: isReceiving }] = useReceivePurchaseMutation();
  const [unloadSale, { isLoading: isUnloadingSale }] = useUnloadSaleMutation();
  const [adjustStock, { isLoading: isAdjustingStock }] = useAdjustStockMutation();

  const queue = getRows(queueData);
  const receipts = getRows(receiptsData);
  const saleQueue = getRows(saleQueueData);
  const stockRows = getRows(stocksData);
  const warehouses = getRows(warehousesData);
  const stockMap = useMemo(() => createStockMap(stockRows), [stockRows]);
  const pickupSales = getRows(pickupSalesData).filter(
    (sale) => sale.status === 'delivered' && sale.delivery_responsible_type === 'pickup'
  );

  const summary = useMemo(
    () => ({
      ready: normalizeCount(
        dashboardData?.ready_for_receiving ??
          dashboardData?.ready_count ??
          dashboardData?.pending_receipts,
        getTotal(queueData)
      ),
      received: normalizeCount(
        dashboardData?.received_count ?? dashboardData?.receipts_count,
        getTotal(receiptsData)
      ),
      totalAmount: normalizeAmount(
        dashboardData?.total_received_amount,
        receipts.reduce((sum, receipt) => sum + Number(receipt.total_amount || 0), 0)
      ),
    }),
    [dashboardData, queueData, receipts, receiptsData]
  );

  const stockSummary = useMemo(
    () => ({
      positions: stockRows.length,
      lowStock: stockRows.filter((item) => isLowStock(Number(item.available ?? item.quantity ?? 0))).length,
    }),
    [stockRows]
  );

  useEffect(() => {
    if (
      queueError ||
      dashboardError ||
      receiptsError ||
      saleQueueError ||
      pickupSalesError ||
      stocksError
    ) {
      message.error('Ошибка при загрузке кабинета кладовщика');
    }
  }, [queueError, dashboardError, receiptsError, saleQueueError, pickupSalesError, stocksError]);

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

  const handleReceive = async (purchase) => {
    try {
      await receivePurchase({
        id: purchase.id,
        note: notes[purchase.id] || 'Товар принят полностью',
        items: getPurchaseItems(purchase)
          .filter((item) => item?.id)
          .map((item) => ({
            item_id: item.id,
            accepted_quantity: String(
              acceptedDrafts[purchase.id]?.[item.id] ?? item.accepted_quantity ?? item.quantity ?? '0'
            ),
          })),
      }).unwrap();
      message.success('Закупка принята на склад');
      setNote(purchase.id, '');
      setAcceptedDrafts((prev) => {
        const next = { ...prev };
        delete next[purchase.id];
        return next;
      });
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

  const openAdjustModal = (stock) => {
    setAdjustingStock(stock);
    adjustForm.setFieldsValue({
      quantity: stock?.quantity ?? '0',
      reserved: stock?.reserved ?? '0',
      note: '',
    });
  };

  const closeAdjustModal = () => {
    setAdjustingStock(null);
    adjustForm.resetFields();
  };

  const handleAdjustStock = async (values) => {
    const quantity = Number(values.quantity || 0);
    const reserved = Number(values.reserved || 0);

    if (quantity < 0 || reserved < 0) {
      message.error('Количество и резерв не могут быть отрицательными');
      return;
    }

    if (reserved > quantity) {
      message.error('Резерв не может быть больше количества');
      return;
    }

    try {
      await adjustStock({
        id: adjustingStock.id,
        quantity: quantity.toFixed(2),
        reserved: reserved.toFixed(2),
        note: values.note || '',
      }).unwrap();
      message.success('Остаток скорректирован');
      closeAdjustModal();
      refetchStocks();
      refetchDashboard();
    } catch (error) {
      console.error('Adjust stock error:', error);
      if (error?.data) {
        Object.entries(error.data).forEach(([field, errors]) => {
          message.error(`${field}: ${Array.isArray(errors) ? errors[0] : errors}`);
        });
      } else {
        message.error('Не удалось скорректировать остаток');
      }
    }
  };

  const isLoading =
    isLoadingQueue || isLoadingReceipts || isLoadingSaleQueue || isLoadingPickupSales;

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

      <Card>
        <CardContent>
          <div className={styles.stockToolbar}>
            <div className={styles.stockToolbarLeft}>
              <h2 className={styles.sectionTitle}>Остатки на складе</h2>
              <Select
                allowClear
                placeholder="Все склады"
                value={selectedWarehouse}
                loading={isLoadingWarehouses}
                onChange={setSelectedWarehouse}
                className={styles.warehouseFilter}
                options={warehouses.map((warehouse) => ({
                  value: warehouse.id,
                  label: warehouse.name,
                }))}
              />
            </div>
          </div>

          <div className={styles.stockSummary}>
            <div className={styles.stockSummaryItem}>
              <span className={styles.summaryLabel}>Позиции</span>
              <strong>{stockSummary.positions}</strong>
            </div>
            <div className={styles.stockSummaryItem}>
              <span className={styles.summaryLabel}>Низкий остаток</span>
              <strong className={styles.warningText}>{stockSummary.lowStock}</strong>
            </div>
          </div>

          {isLoadingStocks ? (
            <div style={{ textAlign: 'center', padding: '40px' }}>
              <Spin size="large" />
            </div>
          ) : stockRows.length === 0 ? (
            <div className={styles.empty}>Остатки по выбранному складу не найдены</div>
          ) : (
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Товар</th>
                    <th>Артикул</th>
                    <th>Склад</th>
                    <th>Количество</th>
                    <th>Резерв</th>
                    <th>Доступно</th>
                    <th>Действие</th>
                  </tr>
                </thead>
                <tbody>
                  {stockRows.map((stock) => {
                    const available = Number(stock.available ?? 0);

                    return (
                      <tr key={stock.id}>
                        <td>{stock.product_name || '-'}</td>
                        <td className={styles.sku}>{stock.product_sku || '-'}</td>
                        <td>{stock.warehouse_name || '-'}</td>
                        <td>
                          <span className={isLowStock(Number(stock.quantity || 0)) ? styles.lowValue : ''}>
                            {stock.quantity ?? 0}
                          </span>
                        </td>
                        <td>{stock.reserved ?? 0}</td>
                        <td>
                          <span className={isLowStock(available) ? styles.lowValue : ''}>
                            {stock.available ?? 0}
                          </span>
                        </td>
                        <td className={styles.actionCell}>
                          <Button variant="outline" size="sm" onClick={() => openAdjustModal(stock)}>
                            Изменить
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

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
                          getPurchaseItems(purchase).map((item, index) => {
                            const stock = resolveStockFromMap(stockMap, item);
                            const acceptedValue = getAcceptedDraftValue(acceptedDrafts, purchase.id, item);

                            return (
                              <div key={item.id || `${purchase.id}-${index}`} className={styles.itemEditorRow}>
                                <div className={styles.itemEditorMain}>
                                  <strong>{getItemLabel(item, index)}</strong>
                                  <span>
                                    Заказано: {formatQuantityWithBoxes(item.quantity, item)}
                                  </span>
                                  <span>
                                    Остаток: {formatStockWithBoxes(stock, item)}
                                  </span>
                                  <span>
                                    ??????? ??????????:{' '}
                                    {formatQuantityWithBoxes(
                                      Math.max(
                                        Number(item.quantity || 0) - Number(acceptedValue || 0),
                                        0
                                      ),
                                      item
                                    )}
                                  </span>
                                </div>
                                <label className={styles.itemEditorField}>
                                  <span>Принять</span>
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
                            ? 'самовывоз'
                            : sale.assigned_agent_name || sale.assigned_driver_name || '-'}
                        </span>
                        <span>Сумма: {formatAmount(sale.total_amount)}</span>
                      </div>
                      {getSaleItems(sale).length > 0 && (
                        <div className={styles.items}>
                          {getSaleItems(sale).map((item, index) => {
                            const stock = resolveStockFromMap(stockMap, item);

                            return (
                              <span
                                key={item.id || `${sale.id}-${index}`}
                                className={`${styles.itemPill} ${isLowStock(stock) ? styles.lowStock : ''}`}
                              >
                                {getItemLabel(item, index)} ? ???????: {formatStockWithBoxes(stock, item)}
                              </span>
                            );
                          })}
                        </div>
                      )}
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
                      {getSaleItems(sale).length > 0 && (
                        <div className={styles.items}>
                          {getSaleItems(sale).map((item, index) => {
                            const stock = resolveStockFromMap(stockMap, item);

                            return (
                              <span
                                key={item.id || `${sale.id}-${index}`}
                                className={`${styles.itemPill} ${isLowStock(stock) ? styles.lowStock : ''}`}
                              >
                                {getItemLabel(item, index)} ? ???????: {formatStockWithBoxes(stock, item)}
                              </span>
                            );
                          })}
                        </div>
                      )}
                      <div className={styles.actions}>
                        <Button onClick={() => setPaymentSale(sale)}>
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
                        <span>
                          Статус: {receipt.status_display || getPurchaseStatusLabel(receipt.status)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <Modal
        title="Ручная корректировка остатка"
        open={Boolean(adjustingStock)}
        onCancel={closeAdjustModal}
        footer={null}
        destroyOnClose
      >
        <Form form={adjustForm} layout="vertical" onFinish={handleAdjustStock}>
          <div className={styles.adjustMeta}>
            <strong>{adjustingStock?.product_name || '-'}</strong>
            <span>{adjustingStock?.warehouse_name || '-'}</span>
          </div>

          <Form.Item
            name="quantity"
            label="Количество"
            rules={[{ required: true, message: 'Введите количество' }]}
          >
            <Input type="number" min="0" step="0.01" disabled={isAdjustingStock} />
          </Form.Item>

          <Form.Item
            name="reserved"
            label="Резерв"
            rules={[{ required: true, message: 'Введите резерв' }]}
          >
            <Input type="number" min="0" step="0.01" disabled={isAdjustingStock} />
          </Form.Item>

          <Form.Item name="note" label="Комментарий">
            <Input.TextArea
              rows={3}
              placeholder="Например: Инвентаризация"
              disabled={isAdjustingStock}
            />
          </Form.Item>

          <div className={styles.modalActions}>
            <Button variant="outline" onClick={closeAdjustModal} disabled={isAdjustingStock}>
              Отмена
            </Button>
            <Button type="primary" htmlType="submit" loading={isAdjustingStock}>
              Сохранить
            </Button>
          </div>
        </Form>
      </Modal>
      <MarkSalePaidModal sale={paymentSale} onClose={() => setPaymentSale(null)} />
    </div>
  );
};

export default WarehouseWorkerDashboardPage;
