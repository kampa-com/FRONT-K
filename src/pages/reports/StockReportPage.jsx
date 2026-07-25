import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pagination, Select, Spin, message } from 'antd';
import { ArrowLeft, FileSpreadsheet, Package } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui';
import { useGetProductsQuery } from '@/api/productApi';
import { useExportReportMutation, useGetStockReportQuery } from '@/api/reportApi';
import { useGetWarehousesQuery } from '@/api/warehouseApi';
import {
  cleanParams,
  downloadBlob,
  formatMoney,
  getBlockCount,
  getBlockResults,
  getItemValue,
  getSummaryValue,
  toList,
  toNumber,
  today,
} from './reportUtils';
import styles from './StockReportPage.module.scss';

const lowStockOptions = [
  { value: true, label: 'Только низкий остаток' },
  { value: false, label: 'Все позиции' },
];

const StockReportPage = ({ embedded = false }) => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({
    warehouse: undefined,
    product: undefined,
    search: '',
    low_stock_only: undefined,
    date: '',
  });
  const [draftFilters, setDraftFilters] = useState(filters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const params = useMemo(
    () =>
      cleanParams({
        warehouse: filters.warehouse,
        product: filters.product,
        search: filters.search,
        low_stock_only: filters.low_stock_only,
        date: filters.date,
        page,
        page_size: pageSize,
      }),
    [filters, page, pageSize]
  );

  const { data, isLoading, error } = useGetStockReportQuery(params);
  const { data: warehousesData } = useGetWarehousesQuery({ page_size: 200 });
  const { data: productsData } = useGetProductsQuery({ page_size: 200 });
  const [exportReport, { isLoading: isExporting }] = useExportReportMutation();

  const rows = getBlockResults(data, 'items', ['items']);
  const itemsCount = getBlockCount(data, 'items', rows.length);
  const lowStock = getBlockResults(data, 'low_stock', ['low_stock']);
  const lowStockCount = getSummaryValue(data, ['low_stock_count'], getBlockCount(data, 'low_stock', lowStock.length));
  const warehouses = toList(warehousesData);
  const reportAsOfDate =
    data?.as_of_date || rows[0]?.as_of_date || lowStock[0]?.as_of_date || filters.date || '';
  const totalValue = getSummaryValue(
    data,
    ['total_value_cost'],
    rows.reduce((sum, item) => sum + toNumber(getItemValue(item, ['value_cost'], 0)), 0)
  );

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке отчета по остаткам');
    }
  }, [error]);

  const applyFilters = () => {
    setPage(1);
    setFilters(draftFilters);
  };

  const handleExport = async () => {
    try {
      const blob = await exportReport({
        reportType: 'stock',
        ...cleanParams({
          warehouse: filters.warehouse,
          product: filters.product,
          search: filters.search,
          low_stock_only: filters.low_stock_only,
          date: filters.date,
        }),
      }).unwrap();
      downloadBlob(blob, `stock-report-${filters.date || today()}.xlsx`);
    } catch (exportError) {
      console.error('Export stock report error:', exportError);
      message.error('Не удалось выгрузить Excel');
    }
  };

  return (
    <div className={styles.container}>
      {!embedded && (
        <div className={styles.header}>
          <Button variant="ghost" onClick={() => navigate('/reports')}>
            <ArrowLeft size={20} />
            Назад к отчетам
          </Button>
        </div>
      )}

      {!embedded && (
        <div className={styles.titleSection}>
          <Package className={styles.icon} />
          <h1 className={styles.title}>Отчет по остаткам</h1>
        </div>
      )}

      <Card>
        <div className={styles.filters}>
          <div className={styles.filterGroup}>
            <Select
              allowClear
              placeholder="Все склады"
              value={draftFilters.warehouse}
              className={`${styles.filterControl} ${styles.warehouseFilter}`}
              onChange={(value) => setDraftFilters((prev) => ({ ...prev, warehouse: value }))}
              options={warehouses.map((item) => ({ value: item.id, label: item.name }))}
            />
            <Select
              allowClear
              placeholder="Товар"
              value={draftFilters.product}
              className={styles.filterControl}
              onChange={(value) => setDraftFilters((prev) => ({ ...prev, product: value }))}
              options={(productsData?.results || []).map((item) => ({
                value: item.id,
                label: item.name,
              }))}
            />
            <Select
              allowClear
              placeholder="Низкий остаток"
              value={draftFilters.low_stock_only}
              className={styles.filterControl}
              onChange={(value) =>
                setDraftFilters((prev) => ({ ...prev, low_stock_only: value }))
              }
              options={lowStockOptions}
            />
            <Input
              type="date"
              value={draftFilters.date}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, date: event.target.value }))
              }
            />
            <Input
              placeholder="Поиск по товару или SKU"
              value={draftFilters.search}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, search: event.target.value }))
              }
            />
          </div>
          <div className={styles.filterActions}>
            <Button variant="outline" onClick={applyFilters}>
              Применить
            </Button>
            <Button variant="outline" onClick={handleExport} loading={isExporting}>
              <FileSpreadsheet size={16} />
              Excel
            </Button>
          </div>
        </div>

        <div className={styles.summary}>
          {reportAsOfDate ? (
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Срез остатков</span>
              <span className={styles.summaryValue}>{reportAsOfDate}</span>
            </div>
          ) : null}
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Стоимость остатков</span>
            <span className={styles.summaryValue}>{formatMoney(totalValue)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Позиций</span>
            <span className={styles.summaryValue}>
              {getSummaryValue(data, ['positions_count'], itemsCount)}
            </span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Количество</span>
            <span className={styles.summaryValue}>
              {getSummaryValue(data, ['total_quantity'], 0)}
            </span>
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
        ) : rows.length === 0 ? (
          <div className={styles.emptyState}>Нет данных по выбранным фильтрам</div>
        ) : (
          <>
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
                          <span
                            className={`${styles.quantity} ${quantity <= minStock ? styles.lowStock : ''}`}
                          >
                            {quantity}
                          </span>
                        </td>
                        <td>{getItemValue(item, ['reserved'], 0)}</td>
                        <td>{getItemValue(item, ['available'], 0)}</td>
                        <td>{minStock}</td>
                        <td className={styles.totalValue}>
                          {formatMoney(getItemValue(item, ['value_cost'], 0))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className={styles.paginationRow}>
              <Pagination
                current={page}
                pageSize={pageSize}
                total={itemsCount}
                showSizeChanger
                onChange={(nextPage, nextPageSize) => {
                  setPage(nextPage);
                  setPageSize(nextPageSize);
                }}
              />
            </div>
          </>
        )}

        {lowStock.length > 0 && (
          <>
            <h2 className={styles.sectionTitle}>Проблемные остатки</h2>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Товар</th>
                    <th>Артикул</th>
                    <th>Склад</th>
                    <th>Количество</th>
                    <th>Мин. остаток</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStock.map((item) => (
                    <tr key={`low-${getItemValue(item, ['id', 'product_id', 'product'])}`}>
                      <td>{getItemValue(item, ['product_name', 'product'])}</td>
                      <td className={styles.sku}>{getItemValue(item, ['sku', 'product_sku'])}</td>
                      <td>{getItemValue(item, ['warehouse_name', 'warehouse'])}</td>
                      <td className={styles.totalValue}>{getItemValue(item, ['quantity'], 0)}</td>
                      <td>{getItemValue(item, ['min_stock', 'minStock'], 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </div>
  );
};

export default StockReportPage;
