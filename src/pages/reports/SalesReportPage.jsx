import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pagination, Select, Spin, message } from 'antd';
import { ArrowLeft, FileSpreadsheet, ShoppingCart } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui';
import { useGetCustomersQuery } from '@/api/customerApi';
import { useExportReportMutation, useGetSalesReportQuery } from '@/api/reportApi';
import { useGetUsersQuery } from '@/api/userApi';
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
import { SALE_STATUS_OPTIONS, DELIVERY_STATUS_OPTIONS } from '../sales/saleWorkflow';
import styles from './StockReportPage.module.scss';

const TOP_PRODUCTS_PAGE_SIZE = 10;

const SalesReportPage = ({ embedded = false }) => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({
    start_date: monthStart(),
    end_date: today(),
    customer: undefined,
    warehouse: undefined,
    status: undefined,
    delivery_status: undefined,
    assigned_agent: undefined,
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
        customer: filters.customer,
        warehouse: filters.warehouse,
        status: filters.status,
        delivery_status: filters.delivery_status,
        assigned_agent: filters.assigned_agent,
        search: filters.search,
        page,
        page_size: pageSize,
        top_products_page: topProductsPage,
        top_products_page_size: TOP_PRODUCTS_PAGE_SIZE,
      }),
    [filters, page, pageSize, topProductsPage]
  );

  const { data, isLoading, error } = useGetSalesReportQuery(params);
  const { data: customersData } = useGetCustomersQuery({ page_size: 200 });
  const { data: warehousesData } = useGetWarehousesQuery({ page_size: 200 });
  const { data: usersData } = useGetUsersQuery({ role: 'agent', page_size: 200 });
  const [exportReport, { isLoading: isExporting }] = useExportReportMutation();

  const rows = getBlockResults(data, 'documents', ['documents']);
  const documentsCount = getBlockCount(data, 'documents', rows.length);
  const topProducts = getBlockResults(data, 'top_products', ['top_products']);
  const topProductsCount = getBlockCount(data, 'top_products', topProducts.length);
  const totalSales = getSummaryValue(
    data,
    ['total_amount', 'total_sales', 'revenue'],
    rows.reduce((sum, item) => sum + toNumber(getItemValue(item, ['total_amount', 'total'], 0)), 0)
  );
  const totalPaid = getSummaryValue(
    data,
    ['paid_amount', 'total_paid'],
    rows.reduce((sum, item) => sum + toNumber(getItemValue(item, ['paid_amount'], 0)), 0)
  );

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке отчета по продажам');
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
        reportType: 'sales',
        ...cleanParams({
          ...getPeriodParams(filters),
          customer: filters.customer,
          warehouse: filters.warehouse,
          status: filters.status,
          delivery_status: filters.delivery_status,
          assigned_agent: filters.assigned_agent,
          search: filters.search,
        }),
      }).unwrap();
      downloadBlob(blob, `sales-report-${today()}.xlsx`);
    } catch (exportError) {
      console.error('Export sales report error:', exportError);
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
          <ShoppingCart className={styles.icon} />
          <h1 className={styles.title}>Отчет по продажам</h1>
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
              placeholder="Клиент"
              value={draftFilters.customer}
              className={styles.filterControl}
              onChange={(value) => setDraftFilters((prev) => ({ ...prev, customer: value }))}
              options={(customersData?.results || []).map((item) => ({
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
              placeholder="Статус продажи"
              value={draftFilters.status}
              className={styles.filterControl}
              onChange={(value) => setDraftFilters((prev) => ({ ...prev, status: value }))}
              options={SALE_STATUS_OPTIONS}
            />
            <Select
              allowClear
              placeholder="Статус доставки"
              value={draftFilters.delivery_status}
              className={styles.filterControl}
              onChange={(value) =>
                setDraftFilters((prev) => ({ ...prev, delivery_status: value }))
              }
              options={DELIVERY_STATUS_OPTIONS}
            />
            <Select
              allowClear
              placeholder="Агент"
              value={draftFilters.assigned_agent}
              className={styles.filterControl}
              onChange={(value) =>
                setDraftFilters((prev) => ({ ...prev, assigned_agent: value }))
              }
              options={(usersData?.results || []).map((item) => ({
                value: item.id,
                label: item.full_name || item.email,
              }))}
            />
            <Input
              placeholder="Поиск по номеру, клиенту, товару"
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
            <span className={styles.summaryLabel}>Сумма продаж</span>
            <span className={styles.summaryValue}>{formatMoney(totalSales)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Оплачено</span>
            <span className={styles.summaryValue}>{formatMoney(totalPaid)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Количество продаж</span>
            <span className={styles.summaryValue}>
              {getSummaryValue(data, ['documents_count'], documentsCount)}
            </span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Долг клиентов</span>
            <span className={styles.summaryValue}>
              {formatMoney(getSummaryValue(data, ['balance'], 0))}
            </span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>
              Скидки ({getSummaryValue(data, ['discounted_count'], 0)} чек.)
            </span>
            <span className={styles.summaryValue}>
              {formatMoney(getSummaryValue(data, ['discount_amount'], 0))}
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
                    <th>Клиент</th>
                    <th>Статус</th>
                    <th>Скидка</th>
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
                      <td>{getItemValue(item, ['customer_name', 'customer.name', 'client'])}</td>
                      <td>{getItemValue(item, ['status_display', 'status'])}</td>
                      <td className={styles.totalValue}>
                        {toNumber(getItemValue(item, ['discount_amount'], 0)) > 0
                          ? formatMoney(getItemValue(item, ['discount_amount'], 0))
                          : '—'}
                      </td>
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
                    <th>Продано</th>
                    <th>Выручка</th>
                  </tr>
                </thead>
                <tbody>
                  {topProducts.map((item) => (
                    <tr key={item.product_id || item.product_name}>
                      <td>{item.product_name}</td>
                      <td>{item.quantity_sold}</td>
                      <td className={styles.totalValue}>{formatMoney(item.revenue)}</td>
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

export default SalesReportPage;
