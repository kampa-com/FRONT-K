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
  item.product_name || item.product?.name || item.name || `РўРѕРІР°СЂ #${item.product || index + 1}`;

const deliveryLabels = {
  pending: 'РћР¶РёРґР°РµС‚',
  delivered: 'Р”РѕСЃС‚Р°РІР»РµРЅ',
  not_delivered: 'РќРµ РґРѕСЃС‚Р°РІР»РµРЅ',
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
      message.error('РћС€РёР±РєР° РїСЂРё Р·Р°РіСЂСѓР·РєРµ РєР°Р±РёРЅРµС‚Р° Р°РіРµРЅС‚Р°');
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
      message.success(deliveryStatus === 'delivered' ? 'Р”РѕСЃС‚Р°РІРєР° РѕС‚РјРµС‡РµРЅР°' : 'РќРµРґРѕСЃС‚Р°РІРєР° РѕС‚РјРµС‡РµРЅР°');
      setNote(sale.id, '');
    } catch (error) {
      console.error('Update delivery status error:', error);
      if (error?.data) {
        Object.entries(error.data).forEach(([field, errors]) => {
          message.error(`${field}: ${Array.isArray(errors) ? errors[0] : errors}`);
        });
      } else {
        message.error('РќРµ СѓРґР°Р»РѕСЃСЊ РѕР±РЅРѕРІРёС‚СЊ РґРѕСЃС‚Р°РІРєСѓ');
      }
    }
  };

  const isLoading = isLoadingCustomers || isLoadingSales || isLoadingDebts || isLoadingReturns;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <UserRoundCheck className={styles.icon} />
          <h1 className={styles.title}>РљР°Р±РёРЅРµС‚ Р°РіРµРЅС‚Р°</h1>
        </div>
        <Button onClick={() => navigate('/sales/returns')}>
          <RotateCcw size={18} />
          РћС„РѕСЂРјРёС‚СЊ РІРѕР·РІСЂР°С‚
        </Button>
      </div>

      <div className={styles.summaryGrid}>
        <Card>
          <CardContent>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>РњРѕРё РєР»РёРµРЅС‚С‹</span>
              <span className={styles.summaryValue}>{summary.customers}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>РџСЂРѕРґР°Р¶Рё</span>
              <span className={styles.summaryValue}>{formatAmount(summary.salesTotal)}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>РџРѕР»СѓС‡РµРЅРѕ</span>
              <span className={styles.summaryValue}>{formatAmount(summary.paidTotal)}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Р”РѕР»Рі РєР»РёРµРЅС‚РѕРІ</span>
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
              <span className={styles.summaryLabel}>РћР¶РёРґР°СЋС‚ РґРѕСЃС‚Р°РІРєРё</span>
              <span className={styles.summaryValue}>{summary.pendingSales}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>РњРѕРё РІРѕР·РІСЂР°С‚С‹</span>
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
                  <h2 className={styles.sectionTitle}>РљР»РёРµРЅС‚С‹</h2>
                </div>
                {customers.length === 0 ? (
                  <div className={styles.empty}>РљР»РёРµРЅС‚РѕРІ РїРѕРєР° РЅРµС‚</div>
                ) : (
                  <div className={styles.cardList}>
                    {customers.map((customer) => (
                      <div key={customer.id} className={styles.itemCard}>
                        <div className={styles.itemHeader}>
                          <strong>{customer.name}</strong>
                          <span className={styles.debtValue}>
                            Р”РѕР»Рі: {formatAmount(customer.balance ?? customer.debt)}
                          </span>
                        </div>
                        <div className={styles.muted}>
                          {customer.phone || customer.email || 'РљРѕРЅС‚Р°РєС‚С‹ РЅРµ СѓРєР°Р·Р°РЅС‹'}
                        </div>
                        <div className={styles.muted}>{customer.address || 'РђРґСЂРµСЃ РЅРµ СѓРєР°Р·Р°РЅ'}</div>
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
                <h2 className={styles.sectionTitle}>РџСЂРѕРґР°Р¶Рё Рё РґРѕСЃС‚Р°РІРєР°</h2>
                {sales.length === 0 ? (
                  <div className={styles.empty}>РџСЂРѕРґР°Р¶ РїРѕРєР° РЅРµС‚</div>
                ) : (
                  <div className={styles.cardList}>
                    {sales.map((sale) => (
                      <div key={sale.id} className={styles.itemCard}>
                        <div className={styles.itemHeader}>
                          <div>
                            <div className={styles.number}>{sale.number}</div>
                            <div className={styles.muted}>
                              {sale.customer_name || '-'} В· {formatDate(sale.date)}
                            </div>
                          </div>
                          <span className={`${styles.statusBadge} ${getDeliveryClass(sale.delivery_status)}`}>
                            {sale.delivery_status_display ||
                              deliveryLabels[sale.delivery_status] ||
                              sale.delivery_status}
                          </span>
                        </div>
                        <div className={styles.saleAmounts}>
                          <span>РЎСѓРјРјР°: <strong>{formatAmount(sale.total_amount)}</strong></span>
                          <span>РћРїР»Р°С‡РµРЅРѕ: <strong>{formatAmount(getSalePaidAmount(sale))}</strong></span>
                          <span className={styles.debtValue}>
                            Р”РѕР»Рі: <strong>{formatAmount(getSaleDebt(sale))}</strong>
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
                                  {getItemLabel(item, index)} В· РѕСЃС‚Р°С‚РѕРє: {stock ?? '-'}
                                </span>
                              );
                            })}
                            {getSaleItems(sale).length > 2 && (
                              <span className={styles.itemPill}>РµС‰С‘ {getSaleItems(sale).length - 2}</span>
                            )}
                          </div>
                        )}

                        <textarea
                          className={styles.note}
                          placeholder="РљРѕРјРјРµРЅС‚Р°СЂРёР№ РїРѕ РґРѕСЃС‚Р°РІРєРµ"
                          value={notes[sale.id] || ''}
                          onChange={(event) => setNote(sale.id, event.target.value)}
                        />
                        <div className={styles.actions}>
                          <Button size="sm" variant="outline" onClick={() => setSelectedSale(sale)}>
                            <Eye size={16} />
                            РўРѕРІР°СЂС‹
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
                                Р”РѕС€РµР»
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
                                РќРµ РґРѕС€РµР»
                              </Button>
                            </>
                          )}
                          {sale.status === 'delivered' && (
                            <Button size="sm" onClick={() => setPaymentSale(sale)}>
                              <CheckCircle2 size={16} />
                              РћРїР»Р°С‡РµРЅРѕ
                            </Button>
                          )}
                          <Button size="sm" variant="outline" onClick={() => navigate('/sales/returns')}>
                            <RotateCcw size={16} />
                            Р’РѕР·РІСЂР°С‚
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
                <h2 className={styles.sectionTitle}>Р’РѕР·РІСЂР°С‚С‹</h2>
                {returns.length === 0 ? (
                  <div className={styles.empty}>Р’РѕР·РІСЂР°С‚РѕРІ РїРѕРєР° РЅРµС‚</div>
                ) : (
                  <div className={styles.cardList}>
                    {returns.map((saleReturn) => (
                      <div key={saleReturn.id} className={styles.itemCard}>
                        <div className={styles.itemHeader}>
                          <div>
                            <div className={styles.number}>{saleReturn.number}</div>
                            <div className={styles.muted}>РџСЂРѕРґР°Р¶Р° {saleReturn.sale_number || saleReturn.sale}</div>
                          </div>
                          <strong>{formatAmount(saleReturn.total_amount)}</strong>
                        </div>
                        <div className={styles.muted}>
                          {saleReturn.resolution_display || saleReturn.resolution} В·{' '}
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

