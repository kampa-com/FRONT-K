import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pagination, Spin, message } from 'antd';
import { Eye, PackageCheck, Truck } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { useGetSalesWarehouseQueueQuery, useUnloadSaleMutation } from '@/api/saleApi';
import { ROUTES } from '@/constants';
import {
  getApiErrorMessage,
  getDeliveryResponsibleLabel,
  getSaleStatusLabel,
} from './saleWorkflow';
import { getRows, getTotal } from '@/utils/apiList';
import styles from './SaleListPage.module.scss';

const getSaleItems = (sale) => (Array.isArray(sale?.items) ? sale.items : []);

const getSaleItemLabel = (item, index) => {
  const quantity = item?.package_name && item?.package_quantity
    ? `${item.package_quantity} ${item.package_name}`
    : `${item.quantity || 0} ${item.unit_display || item.unit || 'ед.'}`;

  const baseQuantity =
    item?.package_name && item?.quantity
      ? ` (${item.quantity} ${item.unit_display || item.unit || 'ед.'})`
      : '';

  return `${item.product_name || item.product?.name || `Товар #${index + 1}`}: ${quantity}${baseQuantity}`;
};

const SaleWarehouseQueuePage = () => {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const { data, isLoading, error } = useGetSalesWarehouseQueueQuery({
    page,
    page_size: pageSize,
  });
  const [unloadSale, { isLoading: isUnloadingSale }] = useUnloadSaleMutation();
  const sales = getRows(data);
  const totalSales = getTotal(data);

  const handleUnloadSale = async (sale) => {
    try {
      await unloadSale({ id: sale.id }).unwrap();
      message.success('Продажа выгружена со склада');
    } catch (unloadError) {
      console.error('Unload sale error:', unloadError);
      message.error(getApiErrorMessage(unloadError, 'Не удалось выгрузить продажу'));
    }
  };

  useEffect(() => {
    if (error) {
      message.error(getApiErrorMessage(error, 'Ошибка при загрузке очереди склада'));
    }
  }, [error]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <Truck className={styles.icon} />
          <h1 className={styles.title}>Очередь склада</h1>
        </div>
      </div>

      <Card>
        {isLoading ? (
          <div style={{ textAlign: 'center', padding: '50px' }}>
            <Spin size="large" />
          </div>
        ) : sales.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '50px', color: '#999' }}>
            Нет продаж, ожидающих выгрузки
          </div>
        ) : (
          <div>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Номер</th>
                    <th>Дата</th>
                    <th>Клиент</th>
                    <th>Склад</th>
                    <th>Товары</th>
                    <th>Доставка</th>
                    <th>Статус</th>
                    <th>Сумма</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.map((sale) => (
                    <tr key={sale.id}>
                      <td className={styles.number}>{sale.number}</td>
                      <td>{new Date(sale.date).toLocaleDateString('ru-RU')}</td>
                      <td>{sale.customer_name || '-'}</td>
                      <td>{sale.warehouse_name || '-'}</td>
                      <td>
                        {getSaleItems(sale).length > 0 ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            {getSaleItems(sale).map((item, index) => (
                              <span key={item.id || `${sale.id}-${index}`}>
                                {getSaleItemLabel(item, index)}
                              </span>
                            ))}
                          </div>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td>{getDeliveryResponsibleLabel(sale)}</td>
                      <td>{getSaleStatusLabel(sale.status, sale.status_display)}</td>
                      <td className={styles.total}>
                        {Number(sale.total_amount || 0).toLocaleString('ru-RU')} сом
                      </td>
                      <td>
                        <div className={styles.actions}>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() =>
                              navigate(`${ROUTES.SALE_WAREHOUSE_VIEW}/${sale.id}`, {
                                state: { from: ROUTES.SALE_WAREHOUSE_QUEUE },
                              })
                            }
                          >
                            <Eye size={18} />
                          </Button>
                          <Button loading={isUnloadingSale} onClick={() => handleUnloadSale(sale)}>
                            <PackageCheck size={16} />
                            Выгрузить
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
              <Pagination
                current={page}
                pageSize={pageSize}
                total={totalSales}
                showSizeChanger
                onChange={(nextPage, nextPageSize) => {
                  setPage(nextPage);
                  setPageSize(nextPageSize);
                }}
              />
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};

export default SaleWarehouseQueuePage;
