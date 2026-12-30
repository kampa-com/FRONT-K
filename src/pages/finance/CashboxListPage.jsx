import { useEffect, useMemo, useState } from 'react';
import { Button, Card, CardContent, Input } from '@/components/ui';
import { Form, Modal, Pagination, Select, Spin, Switch, message } from 'antd';
import { Wallet, Plus } from 'lucide-react';
import {
  useCreateCashboxMutation,
  useGetCashboxesQuery,
} from '@/api/financeApi';
import { getRows, getTotal } from '@/utils/apiList';
import { CURRENCY_LABEL, currencyLabel } from '@/utils/formatters';
import styles from './CashboxListPage.module.scss';

const CashboxListPage = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [filters, setFilters] = useState({
    search: '',
    type: undefined,
    is_active: undefined,
    ordering: '-created_at',
  });
  const [form] = Form.useForm();
  const queryParams = useMemo(
    () =>
      Object.fromEntries(
        Object.entries({
          page,
          page_size: pageSize,
          search: filters.search || undefined,
          type: filters.type,
          is_active: filters.is_active,
          ordering: filters.ordering,
        }).filter(([, value]) => value !== undefined && value !== '')
      ),
    [filters, page, pageSize]
  );
  const { data, isLoading, error } = useGetCashboxesQuery(queryParams);
  const [createCashbox, { isLoading: isCreating }] = useCreateCashboxMutation();
  const cashboxes = getRows(data);
  const totalCashboxes = getTotal(data);
  const totalBalance = cashboxes.reduce((sum, cashbox) => sum + Number(cashbox.balance || 0), 0);

  const handleCreate = async (values) => {
    try {
      await createCashbox({
        name: values.name,
        type: values.type,
        currency: values.currency || 'KGS',
        is_active: values.is_active ?? true,
      }).unwrap();

      message.success('Касса создана');
      form.resetFields();
      setIsModalOpen(false);
    } catch (createError) {
      console.error('Create cashbox error:', createError);
      message.error('Ошибка при создании кассы');
    }
  };

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке касс');
    }
  }, [error]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <Wallet className={styles.icon} />
          <h1 className={styles.title}>Кассы и счета</h1>
        </div>
        <Button onClick={() => setIsModalOpen(true)}>
          <Plus size={20} />
          Добавить кассу
        </Button>
      </div>

      <Card className={styles.totalCard}>
        <CardContent>
          <div className={styles.totalBalance}>
            <span className={styles.totalLabel}>Общий баланс</span>
            <span className={styles.totalValue}>{totalBalance.toLocaleString('ru-RU')} {CURRENCY_LABEL}</span>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: 'var(--space-state)' }}>
          <Spin size="large" />
        </div>
      ) : (
        <div>
          <div className={styles.filterGrid}>
            <Input
              placeholder="Поиск по названию или валюте"
              value={filters.search}
              onChange={(event) => {
                setPage(1);
                setFilters((prev) => ({ ...prev, search: event.target.value }));
              }}
            />
            <Select
              allowClear
              placeholder="Тип"
              value={filters.type}
              onChange={(value) => {
                setPage(1);
                setFilters((prev) => ({ ...prev, type: value }));
              }}
              options={[
                { value: 'cash', label: 'Наличные' },
                { value: 'bank', label: 'Банковский счет' },
              ]}
            />
            <Select
              allowClear
              placeholder="Статус"
              value={filters.is_active}
              onChange={(value) => {
                setPage(1);
                setFilters((prev) => ({ ...prev, is_active: value }));
              }}
              options={[
                { value: true, label: 'Активные' },
                { value: false, label: 'Неактивные' },
              ]}
            />
            <Select
              value={filters.ordering}
              onChange={(value) => {
                setPage(1);
                setFilters((prev) => ({ ...prev, ordering: value }));
              }}
              options={[
                { value: '-created_at', label: 'Сначала новые' },
                { value: 'name', label: 'По названию А-Я' },
                { value: '-name', label: 'По названию Я-А' },
                { value: '-balance', label: 'Баланс по убыванию' },
                { value: 'balance', label: 'Баланс по возрастанию' },
              ]}
            />
          </div>
          <div className={styles.cashboxGrid}>
          {cashboxes.map((cashbox) => (
            <Card key={cashbox.id} className={styles.cashboxCard}>
              <CardContent>
                <div className={styles.cashboxHeader}>
                  <h3 className={styles.cashboxName}>{cashbox.name}</h3>
                  <span className={styles.cashboxBalance}>
                    {Number(cashbox.balance || 0).toLocaleString('ru-RU')} {currencyLabel(cashbox.currency)}
                  </span>
                </div>
                <p className={styles.cashboxDescription}>
                  {cashbox.type === 'bank' ? 'Банковский счет' : 'Наличные'}
                  {' · '}
                  {cashbox.is_active ? 'Активна' : 'Неактивна'}
                </p>
              </CardContent>
            </Card>
          ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--space-md)' }}>
            <Pagination
              current={page}
              pageSize={pageSize}
              total={totalCashboxes}
              showSizeChanger
              onChange={(nextPage, nextPageSize) => {
                setPage(nextPage);
                setPageSize(nextPageSize);
              }}
            />
          </div>
        </div>
      )}

      <Modal
        title="Новая касса"
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ type: 'cash', currency: 'KGS', is_active: true }}
          onFinish={handleCreate}
        >
          <Form.Item name="name" label="Название" rules={[{ required: true, message: 'Введите название' }]}>
            <Input placeholder="Основная касса" disabled={isCreating} />
          </Form.Item>
          <Form.Item name="type" label="Тип" rules={[{ required: true, message: 'Выберите тип' }]}>
            <Select
              disabled={isCreating}
              options={[
                { value: 'cash', label: 'Наличные' },
                { value: 'bank', label: 'Банковский счет' },
              ]}
            />
          </Form.Item>
          <Form.Item name="currency" label="Валюта">
            <Input placeholder="KGS" disabled={isCreating} />
          </Form.Item>
          <Form.Item name="is_active" label="Активна" valuePropName="checked">
            <Switch disabled={isCreating} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={isCreating}>
            Создать
          </Button>
        </Form>
      </Modal>
    </div>
  );
};

export default CashboxListPage;
