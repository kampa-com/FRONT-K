import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pagination, Select, Spin, message } from 'antd';
import { ArrowLeft, History } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui';
import { useGetProductsQuery } from '@/api/productApi';
import { useGetUsersQuery } from '@/api/userApi';
import {
  useGetStockMovementsQuery,
  useGetWarehouseStockMovementsQuery,
  useGetWarehousesQuery,
} from '@/api/warehouseApi';
import { getRows, getTotal } from '@/utils/apiList';
import { cleanParams, toNumber } from './reportUtils';
import styles from './StockReportPage.module.scss';

const movementTypeOptions = [
  { value: 'in', label: 'Приход' },
  { value: 'out', label: 'Расход' },
  { value: 'adjustment', label: 'Корректировка' },
];

const orderingOptions = [
  { value: '-created_at', label: 'Сначала новые' },
  { value: 'created_at', label: 'Сначала старые' },
];

const toMovementNumber = (value) => Number.parseFloat(value || 0);

const formatMovementDelta = (item) => {
  const rawQuantity = item?.quantity;

  if (typeof rawQuantity === 'string' && /^[+-]/.test(rawQuantity.trim())) {
    return rawQuantity;
  }

  const quantity = toMovementNumber(rawQuantity);

  if (item?.movement_type === 'out') {
    return `-${quantity.toLocaleString('ru-RU')}`;
  }

  if (item?.movement_type === 'in') {
    return `+${quantity.toLocaleString('ru-RU')}`;
  }

  return quantity.toLocaleString('ru-RU');
};

const getDeltaClassName = (item) => {
  if (item?.movement_type === 'out') {
    return styles.warning;
  }

  if (item?.movement_type === 'in') {
    return styles.successValue;
  }

  return '';
};

const MovementsReportPage = ({ embedded = false }) => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({
    product: undefined,
    warehouse: undefined,
    movement_type: undefined,
    reference_type: '',
    created_by: undefined,
    date: '',
    date_from: '',
    date_to: '',
    product_name: '',
    warehouse_name: '',
    user: '',
    reference: '',
    note: '',
    search: '',
    ordering: '-created_at',
  });
  const [draftFilters, setDraftFilters] = useState(filters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const baseParams = useMemo(
    () =>
      cleanParams({
        product: filters.product,
        warehouse: filters.warehouse,
        movement_type: filters.movement_type,
        reference_type: filters.reference_type,
        created_by: filters.created_by,
        date: filters.date,
        date_from: filters.date_from,
        date_to: filters.date_to,
        product_name: filters.product_name,
        warehouse_name: filters.warehouse_name,
        user: filters.user,
        reference: filters.reference,
        note: filters.note,
        search: filters.search,
        ordering: filters.ordering,
        page,
        page_size: pageSize,
      }),
    [filters, page, pageSize]
  );

  const listQuery = useGetStockMovementsQuery(baseParams, {
    skip: Boolean(filters.warehouse),
  });

  const warehouseQuery = useGetWarehouseStockMovementsQuery(
    {
      warehouseId: filters.warehouse,
      ...baseParams,
    },
    {
      skip: !filters.warehouse,
    }
  );

  const activeQuery = filters.warehouse ? warehouseQuery : listQuery;
  const { data, isLoading, error } = activeQuery;
  const { data: warehousesData } = useGetWarehousesQuery({ page_size: 200 });
  const { data: productsData } = useGetProductsQuery({ page_size: 200 });
  const { data: usersData } = useGetUsersQuery({ page_size: 200 });

  const rows = getRows(data);
  const total = getTotal(data);
  const warehouses = getRows(warehousesData);
  const products = getRows(productsData);
  const users = getRows(usersData);

  const summary = useMemo(
    () => ({
      incoming: rows.filter((item) => item.movement_type === 'in').length,
      outgoing: rows.filter((item) => item.movement_type === 'out').length,
      adjustments: rows.filter((item) => item.movement_type === 'adjustment').length,
    }),
    [rows]
  );

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке движений остатков');
    }
  }, [error]);

  const applyFilters = () => {
    setPage(1);
    setFilters(draftFilters);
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
          <History className={styles.icon} />
          <h1 className={styles.title}>Движения остатков</h1>
        </div>
      )}

      <Card>
        <div className={styles.filters}>
          <div className={styles.filterGroup}>
            <Select
              allowClear
              placeholder="Товар"
              value={draftFilters.product}
              className={styles.filterControl}
              onChange={(value) => setDraftFilters((prev) => ({ ...prev, product: value }))}
              options={products.map((item) => ({ value: item.id, label: item.name }))}
            />
            <Select
              allowClear
              placeholder="Все склады"
              value={draftFilters.warehouse}
              className={styles.filterControl}
              onChange={(value) => setDraftFilters((prev) => ({ ...prev, warehouse: value }))}
              options={warehouses.map((item) => ({ value: item.id, label: item.name }))}
            />
            <Select
              allowClear
              placeholder="Тип движения"
              value={draftFilters.movement_type}
              className={styles.filterControl}
              onChange={(value) =>
                setDraftFilters((prev) => ({ ...prev, movement_type: value }))
              }
              options={movementTypeOptions}
            />
            <Select
              allowClear
              placeholder="Создал"
              value={draftFilters.created_by}
              className={styles.filterControl}
              onChange={(value) => setDraftFilters((prev) => ({ ...prev, created_by: value }))}
              options={users.map((item) => ({
                value: item.id,
                label: item.full_name || item.email,
              }))}
            />
            <Select
              placeholder="Сортировка"
              value={draftFilters.ordering}
              className={styles.filterControl}
              onChange={(value) => setDraftFilters((prev) => ({ ...prev, ordering: value }))}
              options={orderingOptions}
            />
            <Input
              type="date"
              value={draftFilters.date}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, date: event.target.value }))
              }
            />
            <Input
              type="date"
              value={draftFilters.date_from}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, date_from: event.target.value }))
              }
            />
            <Input
              type="date"
              value={draftFilters.date_to}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, date_to: event.target.value }))
              }
            />
            {/* <Input
              placeholder="Источник: sale, purchase..."
              value={draftFilters.reference}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, reference: event.target.value }))
              }
            /> */}
            {/* <Input
              placeholder="Тип источника"
              value={draftFilters.reference_type}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, reference_type: event.target.value }))
              }
            /> */}
            <Input
              placeholder="Поиск по товару"
              value={draftFilters.product_name}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, product_name: event.target.value }))
              }
            />
            <Input
              placeholder="Поиск по складу"
              value={draftFilters.warehouse_name}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, warehouse_name: event.target.value }))
              }
            />
            <Input
              placeholder="Поиск по пользователю"
              value={draftFilters.user}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, user: event.target.value }))
              }
            />
            <Input
              placeholder="Примечание"
              value={draftFilters.note}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, note: event.target.value }))
              }
            />
            <Input
              placeholder="Общий поиск"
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
            <Button
              variant="outline"
              onClick={() => {
                setPage(1);
                setDraftFilters({
                  product: undefined,
                  warehouse: undefined,
                  movement_type: undefined,
                  reference_type: '',
                  created_by: undefined,
                  date: '',
                  date_from: '',
                  date_to: '',
                  product_name: '',
                  warehouse_name: '',
                  user: '',
                  reference: '',
                  note: '',
                  search: '',
                  ordering: '-created_at',
                });
                setFilters({
                  product: undefined,
                  warehouse: undefined,
                  movement_type: undefined,
                  reference_type: '',
                  created_by: undefined,
                  date: '',
                  date_from: '',
                  date_to: '',
                  product_name: '',
                  warehouse_name: '',
                  user: '',
                  reference: '',
                  note: '',
                  search: '',
                  ordering: '-created_at',
                });
              }}
            >
              Сбросить
            </Button>
          </div>
        </div>

        <div className={styles.summary}>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Всего движений</span>
            <span className={styles.summaryValue}>{total}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Приходы на странице</span>
            <span className={`${styles.summaryValue} ${styles.successValue}`}>{summary.incoming}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Расходы на странице</span>
            <span className={`${styles.summaryValue} ${styles.warning}`}>{summary.outgoing}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Корректировки на странице</span>
            <span className={styles.summaryValue}>{summary.adjustments}</span>
          </div>
        </div>

        {isLoading ? (
          <div style={{ textAlign: 'center', padding: 'var(--space-state)' }}>
            <Spin size="large" />
          </div>
        ) : rows.length === 0 ? (
          <div className={styles.emptyState}>Нет движений по выбранным условиям</div>
        ) : (
          <>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Дата</th>
                    <th>Товар</th>
                    <th>Склад</th>
                    <th>Тип</th>
                    <th>Было</th>
                    <th>Изменение</th>
                    <th>Стало</th>
                    <th>Комментарий</th>
                    <th>Кто</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => (
                    <tr key={item.id}>
                      <td>{new Date(item.created_at).toLocaleString('ru-RU')}</td>
                      <td>{item.product_name || item.product}</td>
                      <td>{item.warehouse_name || item.warehouse}</td>
                      <td>{item.movement_type_display || item.movement_type}</td>
                      <td>{toNumber(item.quantity_before).toLocaleString('ru-RU')}</td>
                      <td className={getDeltaClassName(item)}>{formatMovementDelta(item)}</td>
                      <td>{toNumber(item.quantity_after).toLocaleString('ru-RU')}</td>
                      <td>{item.note || '-'}</td>
                      <td>{item.created_by_name || item.created_by || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className={styles.paginationRow}>
              <Pagination
                current={page}
                pageSize={pageSize}
                total={total}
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

export default MovementsReportPage;
