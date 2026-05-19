import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card } from '@/components/ui';
import { Package, ArrowLeft } from 'lucide-react';
import { Select, Spin, message } from 'antd';
import { useGetStockReportQuery } from '@/api/reportApi';
import { useGetWarehousesQuery } from '@/api/warehouseApi';
import { formatMoney, getItemValue, getSummaryValue, toList, toNumber } from './reportUtils';
import styles from './StockReportPage.module.scss';

const StockReportPage = () => {
  const navigate = useNavigate();
  const [warehouse, setWarehouse] = useState(undefined);
  const { data, isLoading, error } = useGetStockReportQuery(warehouse ? { warehouse } : undefined);
  const { data: warehousesData } = useGetWarehousesQuery();
  const rows = data?.items || toList(data);
  const lowStock = data?.low_stock || [];
  const warehouses = toList(warehousesData);
  const totalValue = getSummaryValue(
    data,
    ['total_value_cost'],
    rows.reduce((sum, item) => sum + toNumber(getItemValue(item, ['value_cost'], 0)), 0)
  );
  const lowStockCount = getSummaryValue(
    data,
    ['low_stock_count'],
    lowStock.length
  );

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке отчета по остаткам');
    }
  }, [error]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Button variant="ghost" onClick={() => navigate('/reports')}>
          <ArrowLeft size={20} />
          Назад к отчетам
        </Button>
      </div>

      <div className={styles.titleSection}>
        <Package className={styles.icon} />
        <h1 className={styles.title}>Отчет по остаткам</h1>
      </div>

      <Card>
        <div className={styles.filters}>
          <div className={styles.filterGroup}>
            <Select
              allowClear
              placeholder="Все склады"
              value={warehouse}
              onChange={setWarehouse}
              className={styles.warehouseFilter}
              options={warehouses.map((item) => ({ value: item.id, label: item.name }))}
            />
          </div>
        </div>

        <div className={styles.summary}>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Стоимость остатков</span>
            <span className={styles.summaryValue}>{formatMoney(totalValue)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Позиций</span>
            <span className={styles.summaryValue}>{getSummaryValue(data, ['positions_count'], rows.length)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Количество</span>
            <span className={styles.summaryValue}>{getSummaryValue(data, ['total_quantity'], 0)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Низкий остаток</span>
            <span className={`${styles.summaryValue} ${styles.warning}`}>{lowStockCount}</span>
          </div>
        </div>

        {isLoading ? (
          <div style={{ textAlign: 'center', padding: '50px' }}>
            <Spin size="large" />
          </div>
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
                  <th>Мин. остаток</th>
                  <th>Стоимость</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => {
                  const quantity = toNumber(getItemValue(item, ['quantity'], 0));
                  const minStock = toNumber(getItemValue(item, ['min_stock', 'minStock'], 0));
                  return (
                    <tr key={getItemValue(item, ['id', 'product', 'product_id'])}>
                      <td>{getItemValue(item, ['product_name', 'product'])}</td>
                      <td className={styles.sku}>{getItemValue(item, ['sku', 'product_sku'])}</td>
                      <td>{getItemValue(item, ['warehouse_name', 'warehouse'])}</td>
                      <td>
                        <span className={`${styles.quantity} ${quantity <= minStock ? styles.lowStock : ''}`}>
                          {quantity}
                        </span>
                      </td>
                      <td>{getItemValue(item, ['reserved'], 0)}</td>
                      <td>{getItemValue(item, ['available'], 0)}</td>
                      <td>{minStock}</td>
                      <td className={styles.totalValue}>{formatMoney(getItemValue(item, ['value_cost'], 0))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};

export default StockReportPage;
