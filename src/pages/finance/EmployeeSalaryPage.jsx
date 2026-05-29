import { useMemo, useState } from 'react';
import { Button, Card, CardContent, Input } from '@/components/ui';
import { Form, Modal, Pagination, Popconfirm, Select, Spin, message } from 'antd';
import { Banknote, CheckCircle2, Plus, XCircle } from 'lucide-react';
import {
  useCreateEmployeeSalaryMutation,
  useGetCashboxesQuery,
  useGetEmployeeSalariesQuery,
  useUpdateEmployeeSalaryMutation,
} from '@/api/financeApi';
import { useGetUsersQuery } from '@/api/userApi';
import { getRows, getTotal } from '@/utils/apiList';
import styles from './PaymentListPage.module.scss';
const today = () => new Date().toISOString().split('T')[0];
const formatAmount = (value) => `${Number(value || 0).toLocaleString('ru-RU')} KGS`;

const statusOptions = [
  { value: 'pending', label: 'Начислена' },
  { value: 'paid', label: 'Оплачена' },
  { value: 'cancelled', label: 'Отменена' },
];

const getStatusLabel = (status, statusDisplay) =>
  statusDisplay || statusOptions.find((item) => item.value === status)?.label || status;

const EmployeeSalaryPage = () => {
  const [filters, setFilters] = useState({ ordering: '-date' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [payingSalary, setPayingSalary] = useState(null);
  const [form] = Form.useForm();
  const [payForm] = Form.useForm();

  const queryParams = useMemo(
    () =>
      Object.fromEntries(
        Object.entries({ ...filters, page, page_size: pageSize }).filter(
          ([, value]) => value !== undefined && value !== ''
        )
      ),
    [filters, page, pageSize]
  );

  const { data, isLoading } = useGetEmployeeSalariesQuery(queryParams);
  const { data: usersData, isLoading: isLoadingUsers } = useGetUsersQuery({ page_size: 200 });
  const { data: cashboxesData, isLoading: isLoadingCashboxes } = useGetCashboxesQuery({ page_size: 200 });
  const [createSalary, { isLoading: isCreating }] = useCreateEmployeeSalaryMutation();
  const [updateSalary, { isLoading: isUpdating }] = useUpdateEmployeeSalaryMutation();

  const salaries = getRows(data);
  const employees = getRows(usersData);
  const cashboxes = getRows(cashboxesData);
  const totalSalaries = getTotal(data);

  const summary = useMemo(
    () =>
      salaries.reduce(
        (acc, salary) => {
          const amount = Number(salary.amount || 0);
          if (salary.status === 'paid') {
            acc.paid += amount;
          } else if (salary.status === 'pending') {
            acc.pending += amount;
          }
          return acc;
        },
        { paid: 0, pending: 0 }
      ),
    [salaries]
  );

  const showApiErrors = (error, fallback) => {
    if (error?.data) {
      Object.entries(error.data).forEach(([field, errors]) => {
        message.error(`${field}: ${Array.isArray(errors) ? errors[0] : errors}`);
      });
      return;
    }

    message.error(fallback);
  };

  const openCreateModal = () => {
    form.setFieldsValue({
      date: today(),
      status: 'pending',
      employee: undefined,
      cashbox: undefined,
      amount: '',
      period_start: undefined,
      period_end: undefined,
      note: '',
    });
    setIsCreateModalOpen(true);
  };

  const handleCreate = async (values) => {
    if (values.status === 'paid' && !values.cashbox) {
      message.error('Для оплаты зарплаты выберите кассу');
      return;
    }

    try {
      await createSalary({
        date: values.date,
        employee: values.employee,
        amount: Number(values.amount || 0).toFixed(2),
        status: values.status,
        ...(values.cashbox ? { cashbox: values.cashbox } : {}),
        period_start: values.period_start || null,
        period_end: values.period_end || null,
        note: values.note || '',
      }).unwrap();
      message.success(values.status === 'paid' ? 'Зарплата оплачена' : 'Зарплата начислена');
      setIsCreateModalOpen(false);
      form.resetFields();
    } catch (error) {
      console.error('Create salary error:', error);
      showApiErrors(error, 'Ошибка при сохранении зарплаты');
    }
  };

  const openPayModal = (salary) => {
    setPayingSalary(salary);
    payForm.setFieldsValue({ cashbox: undefined });
  };

  const handlePay = async (values) => {
    try {
      await updateSalary({ id: payingSalary.id, status: 'paid', cashbox: values.cashbox }).unwrap();
      message.success('Зарплата оплачена');
      setPayingSalary(null);
      payForm.resetFields();
    } catch (error) {
      console.error('Pay salary error:', error);
      showApiErrors(error, 'Ошибка при оплате зарплаты');
    }
  };

  const handleCancel = async (salary) => {
    try {
      await updateSalary({ id: salary.id, status: 'cancelled' }).unwrap();
      message.success('Зарплата отменена');
    } catch (error) {
      console.error('Cancel salary error:', error);
      showApiErrors(error, 'Ошибка при отмене зарплаты');
    }
  };

  const selectedCreateStatus = Form.useWatch('status', form);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <Banknote className={styles.icon} />
          <h1 className={styles.title}>Зарплаты сотрудников</h1>
        </div>
        <Button onClick={openCreateModal}>
          <Plus size={20} />
          Начислить зарплату
        </Button>
      </div>

      <div className={styles.summary}>
        <Card>
          <CardContent>
            <div className={styles.summaryGrid}>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Начислено</span>
                <span className={styles.summaryValue}>{formatAmount(summary.pending)}</span>
              </div>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Оплачено</span>
                <span className={`${styles.summaryValue} ${styles.expense}`}>
                  {formatAmount(summary.paid)}
                </span>
              </div>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Записей</span>
                <span className={styles.summaryValue}>{totalSalaries}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent>
          <div className={styles.filters}>
            <Select
              placeholder="Сотрудник"
              allowClear
              showSearch
              optionFilterProp="label"
              className={styles.filterControl}
              value={filters.employee}
              onChange={(value) => {
                setPage(1);
                setFilters((prev) => ({ ...prev, employee: value }));
              }}
              loading={isLoadingUsers}
              options={employees.map((employee) => ({
                value: employee.id,
                label:
                  employee.full_name ||
                  `${employee.first_name || ''} ${employee.last_name || ''}`.trim() ||
                  employee.email,
              }))}
            />
            <Select
              placeholder="Статус"
              allowClear
              className={styles.filterControl}
              value={filters.status}
              onChange={(value) => {
                setPage(1);
                setFilters((prev) => ({ ...prev, status: value }));
              }}
              options={statusOptions}
            />
            <Select
              placeholder="Касса"
              allowClear
              className={styles.filterControl}
              value={filters.cashbox}
              onChange={(value) => {
                setPage(1);
                setFilters((prev) => ({ ...prev, cashbox: value }));
              }}
              loading={isLoadingCashboxes}
              options={cashboxes.map((cashbox) => ({ value: cashbox.id, label: cashbox.name }))}
            />
            <Input
              type="date"
              className={styles.filterControl}
              value={filters.date || ''}
              onChange={(event) => {
                setPage(1);
                setFilters((prev) => ({ ...prev, date: event.target.value || undefined }));
              }}
            />
            <Select
              className={styles.filterControl}
              value={filters.ordering}
              onChange={(value) => {
                setPage(1);
                setFilters((prev) => ({ ...prev, ordering: value }));
              }}
              options={[
                { value: '-date', label: 'Сначала новые' },
                { value: '-amount', label: 'По сумме' },
                { value: '-paid_at', label: 'По оплате' },
              ]}
            />
          </div>

          {isLoading ? (
            <div style={{ textAlign: 'center', padding: '50px' }}>
              <Spin size="large" />
            </div>
          ) : (
            <>
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Дата</th>
                    <th>Сотрудник</th>
                    <th>Период</th>
                    <th>Сумма</th>
                    <th>Статус</th>
                    <th>Касса</th>
                    <th>Примечание</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {salaries.length === 0 ? (
                    <tr>
                      <td colSpan="8" style={{ textAlign: 'center', color: '#6b7280' }}>
                        Зарплат пока нет
                      </td>
                    </tr>
                  ) : (
                    salaries.map((salary) => (
                      <tr key={salary.id}>
                        <td>{new Date(salary.date).toLocaleDateString('ru-RU')}</td>
                        <td>{salary.employee_name || salary.employee}</td>
                        <td>
                          {salary.period_start || salary.period_end
                            ? `${salary.period_start || '-'} - ${salary.period_end || '-'}`
                            : '-'}
                        </td>
                        <td className={styles.expense}>{formatAmount(salary.amount)}</td>
                        <td>{getStatusLabel(salary.status, salary.status_display)}</td>
                        <td>{salary.cashbox_name || '-'}</td>
                        <td className={styles.description}>{salary.note || '-'}</td>
                        <td>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={salary.status !== 'pending'}
                              onClick={() => openPayModal(salary)}
                            >
                              <CheckCircle2 size={18} />
                            </Button>
                            <Popconfirm
                              title="Отменить зарплату?"
                              okText="Отменить"
                              cancelText="Назад"
                              disabled={salary.status === 'cancelled'}
                              onConfirm={() => handleCancel(salary)}
                            >
                              <Button
                                variant="ghost"
                                size="icon"
                                danger
                                loading={isUpdating}
                                disabled={salary.status === 'cancelled'}
                              >
                                <XCircle size={18} />
                              </Button>
                            </Popconfirm>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                  </tbody>
                </table>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
                <Pagination
                  current={page}
                  pageSize={pageSize}
                  total={totalSalaries}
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

      <Modal
        title="Начислить зарплату"
        open={isCreateModalOpen}
        onCancel={() => setIsCreateModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleCreate}>
          <Form.Item name="date" label="Дата" rules={[{ required: true, message: 'Выберите дату' }]}>
            <Input type="date" disabled={isCreating} />
          </Form.Item>
          <Form.Item name="employee" label="Сотрудник" rules={[{ required: true, message: 'Выберите сотрудника' }]}>
            <Select
              showSearch
              optionFilterProp="label"
              loading={isLoadingUsers}
              disabled={isCreating}
              options={employees.map((employee) => ({
                value: employee.id,
                label:
                  employee.full_name ||
                  `${employee.first_name || ''} ${employee.last_name || ''}`.trim() ||
                  employee.email,
              }))}
            />
          </Form.Item>
          <Form.Item name="status" label="Статус" rules={[{ required: true, message: 'Выберите статус' }]}>
            <Select disabled={isCreating} options={statusOptions.filter((item) => item.value !== 'cancelled')} />
          </Form.Item>
          <Form.Item name="cashbox" label="Касса" rules={selectedCreateStatus === 'paid' ? [{ required: true, message: 'Выберите кассу' }] : []}>
            <Select
              allowClear
              loading={isLoadingCashboxes}
              disabled={isCreating || selectedCreateStatus !== 'paid'}
              options={cashboxes.map((cashbox) => ({ value: cashbox.id, label: cashbox.name }))}
            />
          </Form.Item>
          <Form.Item name="amount" label="Сумма" rules={[{ required: true, message: 'Введите сумму' }]}>
            <Input type="number" min="0.01" step="0.01" disabled={isCreating} />
          </Form.Item>
          <Form.Item name="period_start" label="Начало периода">
            <Input type="date" disabled={isCreating} />
          </Form.Item>
          <Form.Item name="period_end" label="Конец периода">
            <Input type="date" disabled={isCreating} />
          </Form.Item>
          <Form.Item name="note" label="Примечание">
            <Input placeholder="Например: зарплата за май" disabled={isCreating} />
          </Form.Item>
          <Button htmlType="submit" loading={isCreating}>
            Сохранить
          </Button>
        </Form>
      </Modal>

      <Modal
        title={`Оплатить зарплату ${payingSalary?.employee_name || ''}`}
        open={Boolean(payingSalary)}
        onCancel={() => setPayingSalary(null)}
        footer={null}
        destroyOnClose
      >
        <Form form={payForm} layout="vertical" onFinish={handlePay}>
          <Form.Item name="cashbox" label="Касса" rules={[{ required: true, message: 'Выберите кассу' }]}>
            <Select
              loading={isLoadingCashboxes}
              disabled={isUpdating}
              options={cashboxes.map((cashbox) => ({ value: cashbox.id, label: cashbox.name }))}
            />
          </Form.Item>
          <Button htmlType="submit" loading={isUpdating}>
            Оплатить {payingSalary ? formatAmount(payingSalary.amount) : ''}
          </Button>
        </Form>
      </Modal>
    </div>
  );
};

export default EmployeeSalaryPage;
