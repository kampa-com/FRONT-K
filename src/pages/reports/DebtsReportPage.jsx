import { useEffect, useMemo, useState } from 'react';
import { Pagination, Select, Spin, message } from 'antd';
import { FileSpreadsheet, Users } from 'lucide-react';
import { Button, Card, CardContent, Input } from '@/components/ui';
import { useGetCustomersQuery } from '@/api/customerApi';
import { useExportReportMutation, useGetDebtsReportQuery } from '@/api/reportApi';
import { useGetSuppliersQuery } from '@/api/supplierApi';
import {
  cleanParams,
  downloadBlob,
  formatMoney,
  getBlockCount,
  getBlockResults,
  getItemValue,
  getSummaryValue,
  toNumber,
  today,
} from './reportUtils';
import styles from './StockReportPage.module.scss';

const sourceTypeOptions = [
  { value: 'sale', label: 'Продажа' },
  { value: 'purchase', label: 'Закупка' },
  { value: 'payment', label: 'Платеж' },
  { value: 'manual', label: 'Ручной долг' },
];

const directionOptions = [
  { value: 'increase', label: 'Увеличение' },
  { value: 'decrease', label: 'Погашение' },
];

const SOURCE_TYPE_LABELS = {
  sale: 'Продажа',
  purchase: 'Закупка',
  payment: 'Платеж',
  manual: 'Ручной долг',
};

const DIRECTION_LABELS = {
  increase: 'Увеличение',
  decrease: 'Погашение',
};

const formatDate = (value) => (value ? new Date(value).toLocaleDateString('ru-RU') : '-');

const DebtsReportPage = ({ embedded = false }) => {
  // Обычно хватает одного поиска; остальное не должно пугать с порога.
  const [showMore, setShowMore] = useState(false);
  const [filters, setFilters] = useState({
    source_type: undefined,
    direction: undefined,
    customer: undefined,
    supplier: undefined,
    search: '',
    receivables_search: '',
    payables_search: '',
  });
  const [draftFilters, setDraftFilters] = useState(filters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const params = useMemo(
    () =>
      cleanParams({
        source_type: filters.source_type,
        direction: filters.direction,
        customer: filters.customer,
        supplier: filters.supplier,
        search: filters.search,
        receivables_search: filters.receivables_search,
        payables_search: filters.payables_search,
        page,
        page_size: pageSize,
      }),
    [filters, page, pageSize]
  );

  const { data, isLoading, error } = useGetDebtsReportQuery(params);
  const { data: customersData } = useGetCustomersQuery({ page_size: 200 });
  const { data: suppliersData } = useGetSuppliersQuery({ page_size: 200 });
  const [exportReport, { isLoading: isExporting }] = useExportReportMutation();

  const receivables = getBlockResults(data, 'receivables', ['receivables']);
  const payables = getBlockResults(data, 'payables', ['payables']);
  const recentEntries = getBlockResults(data, 'recent_entries', ['recent_entries']);
  const receivablesCount = getBlockCount(data, 'receivables', receivables.length);
  const payablesCount = getBlockCount(data, 'payables', payables.length);
  const recentEntriesCount = getBlockCount(data, 'recent_entries', recentEntries.length);

  const receivable = getSummaryValue(
    data,
    ['receivables_total'],
    receivables.reduce((sum, item) => sum + toNumber(getItemValue(item, ['balance'], 0)), 0)
  );
  const payable = getSummaryValue(
    data,
    ['payables_total'],
    payables.reduce((sum, item) => sum + toNumber(getItemValue(item, ['balance'], 0)), 0)
  );
  const netPosition = getSummaryValue(data, ['net_position'], toNumber(receivable) - toNumber(payable));

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке взаиморасчетов');
    }
  }, [error]);

  const applyFilters = () => {
    setPage(1);
    setFilters(draftFilters);
  };

  const handleExport = async () => {
    try {
      const blob = await exportReport({
        reportType: 'debts',
        ...cleanParams({
          source_type: filters.source_type,
          direction: filters.direction,
          customer: filters.customer,
          supplier: filters.supplier,
          search: filters.search,
          receivables_search: filters.receivables_search,
          payables_search: filters.payables_search,
        }),
      }).unwrap();
      downloadBlob(blob, `debts-report-${today()}.xlsx`);
    } catch (exportError) {
      console.error('Export debts report error:', exportError);
      message.error('Не удалось выгрузить Excel');
    }
  };

  return (
    <div className={styles.container}>
      {!embedded && (
        <div className={styles.titleSection}>
          <Users className={styles.icon} />
          <h1 className={styles.title}>Долги</h1>
        </div>
      )}

      <Card>
        <CardContent>
          <div className={styles.filters}>
            <div className={styles.filterGroup}>
              <Input
                placeholder="Поиск по имени или телефону"
                value={draftFilters.search}
                onChange={(event) =>
                  setDraftFilters((prev) => ({ ...prev, search: event.target.value }))
                }
              />
              {showMore && (
                <>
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
                    placeholder="Источник"
                    value={draftFilters.source_type}
                    className={styles.filterControl}
                    onChange={(value) => setDraftFilters((prev) => ({ ...prev, source_type: value }))}
                    options={sourceTypeOptions}
                  />
                  <Select
                    allowClear
                    placeholder="Направление"
                    value={draftFilters.direction}
                    className={styles.filterControl}
                    onChange={(value) => setDraftFilters((prev) => ({ ...prev, direction: value }))}
                    options={directionOptions}
                  />
                  <Input
                    placeholder="Поиск: кто должен нам"
                    value={draftFilters.receivables_search}
                    onChange={(event) =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        receivables_search: event.target.value,
                      }))
                    }
                  />
                  <Input
                    placeholder="Поиск: кому должны мы"
                    value={draftFilters.payables_search}
                    onChange={(event) =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        payables_search: event.target.value,
                      }))
                    }
                  />
                </>
              )}
            </div>
            <div className={styles.filterActions}>
              <Button variant="ghost" aria-expanded={showMore} onClick={() => setShowMore((prev) => !prev)}>
                {showMore ? 'Скрыть фильтры' : 'Ещё фильтры'}
              </Button>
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
              <span className={styles.summaryLabel}>Нам должны</span>
              <span className={styles.summaryValue}>{formatMoney(receivable)}</span>
            </div>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Мы должны</span>
              <span className={styles.summaryValue}>{formatMoney(payable)}</span>
            </div>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Баланс</span>
              <span className={styles.summaryValue}>{formatMoney(netPosition)}</span>
            </div>
          </div>

          {isLoading ? (
            <div style={{ textAlign: 'center', padding: 'var(--space-state)' }}>
              <Spin size="large" />
            </div>
          ) : (
            <>
              <h2 className={styles.sectionTitle}>Кто должен нам</h2>
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Контрагент</th>
                      <th>Телефон</th>
                      <th>Email</th>
                      <th>Агент</th>
                      <th>Сумма</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receivables.length === 0 ? (
                      <tr>
                        <td colSpan="5" className={styles.emptyState}>
                          Нет данных
                        </td>
                      </tr>
                    ) : (
                      receivables.map((item) => (
                        <tr key={`receivable-${getItemValue(item, ['id', 'name'])}`}>
                          <td>{getItemValue(item, ['name', 'customer_name'])}</td>
                          <td>{getItemValue(item, ['phone'], '-')}</td>
                          <td>{getItemValue(item, ['email'], '-')}</td>
                          <td>{getItemValue(item, ['agent_name'], '-')}</td>
                          <td className={styles.totalValue}>
                            {formatMoney(getItemValue(item, ['balance'], 0))}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <h2 className={styles.sectionTitle}>Кому должны мы</h2>
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Контрагент</th>
                      <th>Телефон</th>
                      <th>Email</th>
                      <th>Сумма</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payables.length === 0 ? (
                      <tr>
                        <td colSpan="4" className={styles.emptyState}>
                          Нет данных
                        </td>
                      </tr>
                    ) : (
                      payables.map((item) => (
                        <tr key={`payable-${getItemValue(item, ['id', 'name'])}`}>
                          <td>{getItemValue(item, ['name', 'supplier_name'])}</td>
                          <td>{getItemValue(item, ['phone'], '-')}</td>
                          <td>{getItemValue(item, ['email'], '-')}</td>
                          <td className={styles.totalValue}>
                            {formatMoney(getItemValue(item, ['balance'], 0))}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <h2 className={styles.sectionTitle}>Последние движения</h2>
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Дата</th>
                      <th>Контрагент</th>
                      <th>Источник</th>
                      <th>Направление</th>
                      <th>Сумма</th>
                      <th>Комментарий</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentEntries.length === 0 ? (
                      <tr>
                        <td colSpan="6" className={styles.emptyState}>
                          Движений по долгам пока нет
                        </td>
                      </tr>
                    ) : (
                      recentEntries.map((entry) => (
                        <tr
                          key={entry.id || `${entry.source_type}-${entry.source_id}-${entry.date}`}
                        >
                          <td>{formatDate(entry.date)}</td>
                          <td>{getItemValue(entry, ['customer_name', 'supplier_name', 'name'])}</td>
                          <td>
                            {entry.source_type_display ||
                              SOURCE_TYPE_LABELS[entry.source_type] ||
                              entry.source_type ||
                              '-'}
                          </td>
                          <td>
                            {entry.direction_display ||
                              DIRECTION_LABELS[entry.direction] ||
                              entry.direction ||
                              '-'}
                          </td>
                          <td className={styles.totalValue}>{formatMoney(entry.amount)}</td>
                          <td>{entry.note || '-'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className={styles.paginationRow}>
                <Pagination
                  current={page}
                  pageSize={pageSize}
                  total={Math.max(receivablesCount, payablesCount, recentEntriesCount)}
                  showSizeChanger
                  onChange={(nextPage, nextPageSize) => {
                    setPage(nextPage);
                    setPageSize(nextPageSize);
                  }}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default DebtsReportPage;
