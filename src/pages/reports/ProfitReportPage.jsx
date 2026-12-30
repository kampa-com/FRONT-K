import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pagination, Select, Spin, message } from 'antd';
import { ArrowLeft, FileSpreadsheet, TrendingUp } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui';
import { useGetCustomersQuery } from '@/api/customerApi';
import { useGetProductsQuery } from '@/api/productApi';
import { useExportReportMutation, useGetProfitReportQuery } from '@/api/reportApi';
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
import styles from './StockReportPage.module.scss';

const ProfitReportPage = ({ embedded = false }) => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({
    start_date: monthStart(),
    end_date: today(),
    warehouse: undefined,
    customer: undefined,
    product: undefined,
    search: '',
  });
  const [draftFilters, setDraftFilters] = useState(filters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const params = useMemo(
    () =>
      cleanParams({
        ...getPeriodParams(filters),
        warehouse: filters.warehouse,
        customer: filters.customer,
        product: filters.product,
        search: filters.search,
        page,
        page_size: pageSize,
      }),
    [filters, page, pageSize]
  );

  const { data, isLoading, error } = useGetProfitReportQuery(params);
  const { data: customersData } = useGetCustomersQuery({ page_size: 200 });
  const { data: productsData } = useGetProductsQuery({ page_size: 200 });
  const { data: warehousesData } = useGetWarehousesQuery({ page_size: 200 });
  const [exportReport, { isLoading: isExporting }] = useExportReportMutation();

  const rows = getBlockResults(data, 'items', ['items']);
  const itemsCount = getBlockCount(data, 'items', rows.length);
  const revenue = getSummaryValue(data, ['revenue', 'total_sales'], 0);
  const cost = getSummaryValue(data, ['cost'], 0);
  // Скидки на чеки уменьшают прибыль; по товарам они не раскладываются.
  const discount = getSummaryValue(data, ['discount'], 0);
  const profit = getSummaryValue(
    data,
    ['profit'],
    toNumber(revenue) - toNumber(discount) - toNumber(cost)
  );

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке отчета о прибыли');
    }
  }, [error]);

  const applyFilters = () => {
    setPage(1);
    setFilters(draftFilters);
  };

  const handleExport = async () => {
    try {
      const blob = await exportReport({
        reportType: 'profit',
        ...cleanParams({
          ...getPeriodParams(filters),
          warehouse: filters.warehouse,
          customer: filters.customer,
          product: filters.product,
          search: filters.search,
        }),
      }).unwrap();
      downloadBlob(blob, `profit-report-${today()}.xlsx`);
    } catch (exportError) {
      console.error('Export profit report error:', exportError);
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
          <TrendingUp className={styles.icon} />
          <h1 className={styles.title}>Отчет о прибыли</h1>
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
              placeholder="Товар"
              value={draftFilters.product}
              className={styles.filterControl}
              onChange={(value) => setDraftFilters((prev) => ({ ...prev, product: value }))}
              options={(productsData?.results || []).map((item) => ({
                value: item.id,
                label: item.name,
              }))}
            />
            <Input
              placeholder="Поиск по товару или клиенту"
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
            <span className={styles.summaryLabel}>Доход</span>
            <span className={styles.summaryValue}>{formatMoney(revenue)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Скидки</span>
            <span className={styles.summaryValue}>{formatMoney(discount)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Расход</span>
            <span className={styles.summaryValue}>{formatMoney(cost)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Прибыль</span>
            <span className={styles.summaryValue}>{formatMoney(profit)}</span>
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
                    <th>Товар</th>
                    <th>Продано</th>
                    <th>Доход</th>
                    <th>Себестоимость</th>
                    <th>Прибыль</th>
                    <th>Рентабельность</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => {
                    const itemRevenue = toNumber(getItemValue(item, ['revenue', 'sales'], 0));
                    const itemProfit = toNumber(getItemValue(item, ['profit'], 0));

                    return (
                      <tr key={getItemValue(item, ['product_id', 'id'])}>
                        <td>{getItemValue(item, ['product_name'])}</td>
                        <td>{getItemValue(item, ['quantity_sold'], 0)}</td>
                        <td className={styles.totalValue}>{formatMoney(itemRevenue)}</td>
                        <td className={styles.totalValue}>
                          {formatMoney(getItemValue(item, ['cost'], 0))}
                        </td>
                        <td className={styles.totalValue}>{formatMoney(itemProfit)}</td>
                        <td>{itemRevenue ? Math.round((itemProfit / itemRevenue) * 100) : 0}%</td>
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
      </Card>
    </div>
  );
};

export default ProfitReportPage;
