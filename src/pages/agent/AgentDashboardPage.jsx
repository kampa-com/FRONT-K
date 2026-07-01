import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Spin, message } from 'antd';
import { CheckCircle2, Eye, RotateCcw, UserRoundCheck, Users, XCircle } from 'lucide-react';
import { Card, CardContent, Button } from '@/components/ui';
import { useGetMyCustomersQuery, useGetMyDebtsQuery, useGetMyReturnsQuery, useGetMySalesQuery } from '@/api/userApi';
import { useUpdateSaleDeliveryStatusMutation } from '@/api/saleApi';
import { getRows, getTotal } from '@/utils/apiList';
import { useGetStocksQuery } from '@/api/warehouseApi';
import { createStockMap, isLowStock, resolveStockFromMap } from '@/utils/productStock';
import SaleItemsPreview from '@/pages/sales/SaleItemsPreview';
import MarkSalePaidModal from '@/pages/sales/MarkSalePaidModal';
import styles from './AgentDashboardPage.module.scss';

const formatAmount = (value) => `${Number(value || 0).toLocaleString('ru-RU')} KGS`;
const formatDate = (value) => (value ? new Date(value).toLocaleDateString('ru-RU') : '-');
const toNumber = (value) => Number(value || 0);
const getSalePaidAmount = (sale) => toNumber(sale?.paid_amount ?? sale?.amount_paid);
const getSaleDebt = (sale) =>
  toNumber(sale?.balance ?? sale?.debt ?? sale?.amount_due ?? toNumber(sale?.total_amount) - getSalePaidAmount(sale));
const getSaleItems = (sale) => (Array.isArray(sale?.items) ? sale.items : []);
const getItemLabel = (item, index) =>
  item.product_name || item.product?.name || item.name || `Товар #${item.product || index + 1}`;

const deliveryLabels = {
  pending: 'Ожидает',
  delivered: 'Доставлен',
  not_delivered: 'Не доставлен',
};

const getDeliveryClass = (status) =>
  ({
    delivered: styles.statusDelivered,
    not_delivered: styles.statusNotDelivered,
    pending: styles.statusPending,
  }[status] || styles.statusPending);

const AgentDashboardPage = () => {
  const navigate = useNavigate();
  const [notes, setNotes] = useState({});
  const [selectedSale, setSelectedSale] = useState(null);
  const [paymentSale, setPaymentSale] = useState(null);
  const {
    data: customersData,
    isLoading: isLoadingCustomers,
    error: customersError,
  } = useGetMyCustomersQuery({ page_size: 10 });
  const {
    data: salesData,
    isLoading: isLoadingSales,
    error: salesError,
  } = useGetMySalesQuery({ page_size: 200 });
  const {
    data: debtsData,
    isLoading: isLoadingDebts,
    error: debtsError,
  } = useGetMyDebtsQuery({ page_size: 50 });
  const { data: pendingSalesData } = useGetMySalesQuery({ page_size: 1, delivery_status: 'pending' });
  const {
    data: returnsData,
    isLoading: isLoadingReturns,
    error: returnsError,
  } = useGetMyReturnsQuery({ page_size: 10 });
  const { data: stocksData } = useGetStocksQuery({ page_size: 1000 });
  const [updateDeliveryStatus, { isLoading: isUpdatingDelivery }] =
    useUpdateSaleDeliveryStatusMutation();

  const customers = getRows(customersData);
  const debtCustomers = getRows(debtsData?.customers);
  const debtSummary = debtsData?.summary || {};
  const sales = getRows(salesData);
  const returns = getRows(returnsData);
  const stockMap = useMemo(() => createStockMap(getRows(stocksData)), [stocksData]);

  const summary = useMemo(
    () => ({
      customers: getTotal(customersData),
      debtCustomers: toNumber(debtSummary.customers_count),
      pendingSales: getTotal(pendingSalesData),
      returns: getTotal(returnsData),
      salesTotal: sales.reduce((sum, sale) => sum + toNumber(sale.total_amount), 0),
      paidTotal: sales.reduce((sum, sale) => sum + getSalePaidAmount(sale), 0),
      debtTotal: toNumber(debtSummary.total_balance),
    }),
    [customersData, debtSummary.customers_count, debtSummary.total_balance, pendingSalesData, returnsData, sales]
  );

  useEffect(() => {
    if (customersError || salesError || returnsError) {
      message.error('Ошибка при загрузке кабинета агента');
    }
  }, [customersError, salesError, returnsError]);

  const setNote = (saleId, value) => {
    setNotes((prev) => ({ ...prev, [saleId]: value }));
  };

  const handleDeliveryStatus = async (sale, deliveryStatus) => {
    try {
      await updateDeliveryStatus({
        id: sale.id,
        delivery_status: deliveryStatus,
        note: notes[sale.id] || '',
      }).unwrap();
      message.success(deliveryStatus === 'delivered' ? 'Доставка отмечена' : 'Недоставка отмечена');
      setNote(sale.id, '');
    } catch (error) {
      console.error('Update delivery status error:', error);
      if (error?.data) {
        Object.entries(error.data).forEach(([field, errors]) => {
          message.error(`${field}: ${Array.isArray(errors) ? errors[0] : errors}`);
        });
      } else {
        message.error('Не удалось обновить доставку');
      }
    }
  };

  const isLoading = isLoadingCustomers || isLoadingSales || isLoadingDebts || isLoadingReturns;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <UserRoundCheck className={styles.icon} />
          <h1 className={styles.title}>Кабинет агента</h1>
        </div>
        <Button onClick={() => navigate('/sales/returns')}>
          <RotateCcw size={18} />
          Оформить возврат
        </Button>
      </div>

      <div className={styles.summaryGrid}>
        <Card>
          <CardContent>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Мои клиенты</span>
              <span className={styles.summaryValue}>{summary.customers}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Продажи</span>
              <span className={styles.summaryValue}>{formatAmount(summary.salesTotal)}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Получено</span>
              <span className={styles.summaryValue}>{formatAmount(summary.paidTotal)}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Долг клиентов</span>
              <span className={`${styles.summaryValue} ${styles.debtValue}`}>
                {formatAmount(summary.debtTotal)}
              </span>
              <span className={styles.muted}>{'Клиентов с долгом: '}{summary.debtCustomers}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Ожидают доставки</span>
              <span className={styles.summaryValue}>{summary.pendingSales}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Мои возвраты</span>
              <span className={styles.summaryValue}>{summary.returns}</span>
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
              <div className={styles.section}>
                <div className={styles.titleSection}>
                  <Users size={20} className={styles.icon} />
                  <h2 className={styles.sectionTitle}>Клиенты</h2>
                </div>
                {customers.length === 0 ? (
                  <div className={styles.empty}>Клиентов пока нет</div>
                ) : (
                  <div className={styles.cardList}>
                    {customers.map((customer) => (
                      <div key={customer.id} className={styles.itemCard}>
                        <div className={styles.itemHeader}>
                          <strong>{customer.name}</strong>
                          <span className={styles.debtValue}>
                            Долг: {formatAmount(customer.balance ?? customer.debt)}
                          </span>
                        </div>
                        <div className={styles.muted}>
                          {customer.phone || customer.email || 'Контакты не указаны'}
                        </div>
                        <div className={styles.muted}>{customer.address || 'Адрес не указан'}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <div className={styles.section}>
                <h2 className={styles.sectionTitle}>Продажи и доставка</h2>
                {sales.length === 0 ? (
                  <div className={styles.empty}>Продаж пока нет</div>
                ) : (
                  <div className={styles.cardList}>
                    {sales.map((sale) => (
                      <div key={sale.id} className={styles.itemCard}>
                        <div className={styles.itemHeader}>
                          <div>
                            <div className={styles.number}>{sale.number}</div>
                            <div className={styles.muted}>
                              {sale.customer_name || '-'} · {formatDate(sale.date)}
                            </div>
                          </div>
                          <span className={`${styles.statusBadge} ${getDeliveryClass(sale.delivery_status)}`}>
                            {sale.delivery_status_display ||
                              deliveryLabels[sale.delivery_status] ||
                              sale.delivery_status}
                          </span>
                        </div>
                        <div className={styles.saleAmounts}>
                          <span>Сумма: <strong>{formatAmount(sale.total_amount)}</strong></span>
                          <span>Оплачено: <strong>{formatAmount(getSalePaidAmount(sale))}</strong></span>
                          <span className={styles.debtValue}>
                            Долг: <strong>{formatAmount(getSaleDebt(sale))}</strong>
                          </span>
                        </div>

                        {getSaleItems(sale).length > 0 && (
                          <div className={styles.itemList}>
                            {getSaleItems(sale).slice(0, 2).map((item, index) => {
                              const stock = resolveStockFromMap(stockMap, item);

                              return (
                                <span
                                  key={item.id || `${sale.id}-${index}`}
                                  className={`${styles.itemPill} ${isLowStock(stock) ? styles.lowStock : ''}`}
                                >
                                  {getItemLabel(item, index)} · остаток: {stock ?? '-'}
                                </span>
                              );
                            })}
                            {getSaleItems(sale).length > 2 && (
                              <span className={styles.itemPill}>ещё {getSaleItems(sale).length - 2}</span>
                            )}
                          </div>
                        )}

                        <textarea
                          className={styles.note}
                          placeholder="Комментарий по доставке"
                          value={notes[sale.id] || ''}
                          onChange={(event) => setNote(sale.id, event.target.value)}
                        />
                        <div className={styles.actions}>
                          <Button size="sm" variant="outline" onClick={() => setSelectedSale(sale)}>
                            <Eye size={16} />
                            Товары
                          </Button>
                          {sale.status === 'shipped' && (
                            <>
                              <Button
                                size="sm"
                                loading={isUpdatingDelivery}
                                disabled={sale.delivery_status === 'delivered'}
                                onClick={() => handleDeliveryStatus(sale, 'delivered')}
                              >
                                <CheckCircle2 size={16} />
                                Дошел
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                danger
                                loading={isUpdatingDelivery}
                                disabled={sale.delivery_status === 'not_delivered'}
                                onClick={() => handleDeliveryStatus(sale, 'not_delivered')}
                              >
                                <XCircle size={16} />
                                Не дошел
                              </Button>
                            </>
                          )}
                          {sale.status === 'delivered' && (
                            <Button size="sm" onClick={() => setPaymentSale(sale)}>
                              <CheckCircle2 size={16} />
                              Оплачено
                            </Button>
                          )}
                          <Button size="sm" variant="outline" onClick={() => navigate('/sales/returns')}>
                            <RotateCcw size={16} />
                            Возврат
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <div className={styles.section}>
                <h2 className={styles.sectionTitle}>Возвраты</h2>
                {returns.length === 0 ? (
                  <div className={styles.empty}>Возвратов пока нет</div>
                ) : (
                  <div className={styles.cardList}>
                    {returns.map((saleReturn) => (
                      <div key={saleReturn.id} className={styles.itemCard}>
                        <div className={styles.itemHeader}>
                          <div>
                            <div className={styles.number}>{saleReturn.number}</div>
                            <div className={styles.muted}>Продажа {saleReturn.sale_number || saleReturn.sale}</div>
                          </div>
                          <strong>{formatAmount(saleReturn.total_amount)}</strong>
                        </div>
                        <div className={styles.muted}>
                          {saleReturn.resolution_display || saleReturn.resolution} ·{' '}
                          {saleReturn.status_display || saleReturn.status}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <SaleItemsPreview sale={selectedSale} open={Boolean(selectedSale)} onClose={() => setSelectedSale(null)} />
      <MarkSalePaidModal sale={paymentSale} onClose={() => setPaymentSale(null)} />
    </div>
  );
};

export default AgentDashboardPage;

