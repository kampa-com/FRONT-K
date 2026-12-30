import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pagination, Select, Spin, message } from 'antd';
import { ArrowLeft, FileSpreadsheet, ShoppingBag } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui';
import { useGetPurchasesReportQuery, useExportReportMutation } from '@/api/reportApi';
import { useGetSuppliersQuery } from '@/api/supplierApi';
import { useGetWarehousesQuery } from '@/api/warehouseApi';
import {
  cleanParams,
  downloadBlob,
  formatMoney,
  getBlockCount,
  getBlockResults,
  getItemValue,
  getPeriodParams,
  getSummaryValue,
  monthStart,
  toNumber,
  today,
} from './reportUtils';
import { PURCHASE_STATUS_LABELS } from '../purchases/purchaseWorkflow';
import styles from './StockReportPage.module.scss';

const TOP_PRODUCTS_PAGE_SIZE = 10;

const purchaseStatusOptions = Object.entries(PURCHASE_STATUS_LABELS).map(([value, label]) => ({
  value,
  label,
}));

const PurchasesReportPage = ({ embedded = false }) => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({
    start_date: monthStart(),
    end_date: today(),
    supplier: undefined,
    warehouse: undefined,
    status: undefined,
    search: '',
  });
  const [draftFilters, setDraftFilters] = useState(filters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  // «Топ товаров» пагинируется на бэкенде отдельным параметром, а не общим page —
  // иначе перелистывание топа сбивало бы основную таблицу документов, и наоборот.
  const [topProductsPage, setTopProductsPage] = useState(1);

  const params = useMemo(
    () =>
      cleanParams({
        ...getPeriodParams(filters),
        supplier: filters.supplier,
        warehouse: filters.warehouse,
        status: filters.status,
        search: filters.search,
        page,
        page_size: pageSize,
        top_products_page: topProductsPage,
        top_products_page_size: TOP_PRODUCTS_PAGE_SIZE,
      }),
    [filters, page, pageSize, topProductsPage]
  );

  const { data, isLoading, error } = useGetPurchasesReportQuery(params);
  const { data: suppliersData } = useGetSuppliersQuery({ page_size: 200 });
  const { data: warehousesData } = useGetWarehousesQuery({ page_size: 200 });
  const [exportReport, { isLoading: isExporting }] = useExportReportMutation();

  const rows = getBlockResults(data, 'documents', ['documents']);
  const documentsCount = getBlockCount(data, 'documents', rows.length);
  const topProducts = getBlockResults(data, 'top_products', ['top_products']);
  const topProductsCount = getBlockCount(data, 'top_products', topProducts.length);
  const totalPurchases = getSummaryValue(
    data,
    ['total_purchases', 'total_amount'],
    rows.reduce((sum, item) => sum + toNumber(getItemValue(item, ['total_amount', 'total'], 0)), 0)
  );
  const totalPaid = getSummaryValue(
    data,
    ['paid_amount', 'total_paid'],
    rows.reduce((sum, item) => sum + toNumber(getItemValue(item, ['paid_amount'], 0)), 0)
  );

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке отчета по закупкам');
    }
  }, [error]);

  const applyFilters = () => {
    setPage(1);
    setTopProductsPage(1);
    setFilters(draftFilters);
  };

  const handleExport = async () => {
    try {
      const blob = await exportReport({
        reportType: 'purchases',
        ...cleanParams({
          ...getPeriodParams(filters),
          supplier: filters.supplier,
          warehouse: filters.warehouse,
          status: filters.status,
          search: filters.search,
        }),
      }).unwrap();
      downloadBlob(blob, `purchases-report-${today()}.xlsx`);
    } catch (exportError) {
      console.error('Export purchases report error:', exportError);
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
          <ShoppingBag className={styles.icon} />
          <h1 className={styles.title}>Отчет по закупкам</h1>
        </div>
      )}

      <Card>
        <div className={styles.filters}>
          <div className={styles.filterGroup}>
            <Input
              type="date"
              value={draftFilters.start_date}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, start_date: event.target.value }))
              }
            />
            <Input
              type="date"
              value={draftFilters.end_date}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, end_date: event.target.value }))
              }
            />
            <Select
              allowClear
              placeholder="Поставщик"
              value={draftFilters.supplier}
              className={styles.filterControl}
              onChange={(value) => setDraftFilters((prev) => ({ ...prev, supplier: value }))}
              options={(suppliersData?.results || []).map((item) => ({
                value: item.id,
                label: item.name,
              }))}
            />
            <Select
              allowClear
              placeholder="Склад"
              value={draftFilters.warehouse}
              className={styles.filterControl}
              onChange={(value) => setDraftFilters((prev) => ({ ...prev, warehouse: value }))}
              options={(warehousesData?.results || []).map((item) => ({
                value: item.id,
                label: item.name,
              }))}
            />
            <Select
              allowClear
              placeholder="Статус"
              value={draftFilters.status}
              className={styles.filterControl}
              onChange={(value) => setDraftFilters((prev) => ({ ...prev, status: value }))}
              options={purchaseStatusOptions}
            />
            <Input
              placeholder="Поиск по номеру, поставщику, товару"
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
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Сумма закупок</span>
            <span className={styles.summaryValue}>{formatMoney(totalPurchases)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Оплачено</span>
            <span className={styles.summaryValue}>{formatMoney(totalPaid)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Количество закупок</span>
            <span className={styles.summaryValue}>
              {getSummaryValue(data, ['documents_count'], documentsCount)}
            </span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Долг поставщикам</span>
            <span className={styles.summaryValue}>
              {formatMoney(getSummaryValue(data, ['balance'], 0))}
            </span>
          </div>
        </div>

        {isLoading ? (
          <div style={{ textAlign: 'center', padding: 'var(--space-state)' }}>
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
                    <th>Дата</th>
                    <th>Номер</th>
                    <th>Поставщик</th>
                    <th>Статус</th>
                    <th>Сумма</th>
                    <th>Оплачено</th>
                    <th>Долг</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => (
                    <tr key={getItemValue(item, ['id', 'number'])}>
                      <td>{new Date(getItemValue(item, ['date'])).toLocaleDateString('ru-RU')}</td>
                      <td className={styles.sku}>{getItemValue(item, ['number'])}</td>
                      <td>{getItemValue(item, ['supplier_name', 'supplier'])}</td>
                      <td>{getItemValue(item, ['status_display', 'status'])}</td>
                      <td className={styles.totalValue}>
                        {formatMoney(getItemValue(item, ['total_amount', 'total'], 0))}
                      </td>
                      <td className={styles.totalValue}>
                        {formatMoney(getItemValue(item, ['paid_amount'], 0))}
                      </td>
                      <td className={styles.totalValue}>
                        {formatMoney(getItemValue(item, ['balance'], 0))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className={styles.paginationRow}>
              <Pagination
                current={page}
                pageSize={pageSize}
                total={documentsCount}
                showSizeChanger
                onChange={(nextPage, nextPageSize) => {
                  setPage(nextPage);
                  setPageSize(nextPageSize);
                }}
              />
            </div>
          </>
        )}

        {topProducts.length > 0 && (
          <>
            <h2 className={styles.sectionTitle}>Топ товаров</h2>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Товар</th>
                    <th>Закуплено</th>
                    <th>Сумма</th>
                  </tr>
                </thead>
                <tbody>
                  {topProducts.map((item) => (
                    <tr key={item.product_id || item.product_name}>
                      <td>{item.product_name}</td>
                      <td>{item.quantity_purchased}</td>
                      <td className={styles.totalValue}>{formatMoney(item.total_cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {topProductsCount > TOP_PRODUCTS_PAGE_SIZE && (
              <div className={styles.paginationRow}>
                <Pagination
                  current={topProductsPage}
                  pageSize={TOP_PRODUCTS_PAGE_SIZE}
                  total={topProductsCount}
                  showSizeChanger={false}
                  onChange={(nextPage) => setTopProductsPage(nextPage)}
                />
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
};

export default PurchasesReportPage;
