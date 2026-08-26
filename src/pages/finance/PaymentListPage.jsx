import { useMemo, useState } from 'react';
import { Button, Card, CardContent, Input } from '@/components/ui';
import { Alert, Form, Modal, Pagination, Select, Spin, message } from 'antd';
import { Plus, Wallet } from 'lucide-react';
import {
  useCreateExpenseMutation,
  useCreatePaymentMutation,
  useGetCashboxesQuery,
  useGetExpensesQuery,
  useGetPaymentsQuery,
  useGetTransactionsQuery,
} from '@/api/financeApi';
import { useGetPurchasesQuery } from '@/api/purchaseApi';
import { useGetSalesQuery } from '@/api/saleApi';
import { getRows, getTotal } from '@/utils/apiList';
import { getApiErrorMessages } from '@/utils/apiError';
import styles from './PaymentListPage.module.scss';
import { today } from '@utils/date';

const buildQueryParams = (params) =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== ''));

const PAYMENT_METHOD_OPTIONS = [
  { value: 'cash', label: 'Наличные' },
  { value: 'bank_transfer', label: 'Банковский перевод' },
  { value: 'card', label: 'Карта' },
  { value: 'other', label: 'Другое' },
];

const DIRECTION_OPTIONS = [
  { value: 'in', label: 'Приход' },
  { value: 'out', label: 'Расход' },
];

const TRANSACTION_SOURCE_OPTIONS = [
  { value: 'payment', label: 'Платеж' },
  { value: 'employee_salary', label: 'Зарплата' },
  { value: 'sale_expense', label: 'Расход продажи' },
];

const PaymentListPage = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [documentType, setDocumentType] = useState('sale');
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [paymentsPageSize, setPaymentsPageSize] = useState(20);
  const [transactionsPage, setTransactionsPage] = useState(1);
  const [transactionsPageSize, setTransactionsPageSize] = useState(20);
  const [expensesPage, setExpensesPage] = useState(1);
  const [expensesPageSize, setExpensesPageSize] = useState(20);
  const [paymentFilters, setPaymentFilters] = useState({
    search: '',
    direction: undefined,
    method: undefined,
    cashbox: undefined,
    date_from: undefined,
    date_to: undefined,
    ordering: '-date',
  });
  const [transactionFilters, setTransactionFilters] = useState({
    search: '',
    direction: undefined,
    source_type: undefined,
    cashbox: undefined,
    date_from: undefined,
    date_to: undefined,
    ordering: '-date',
  });
  const [form] = Form.useForm();

  const paymentsQueryParams = useMemo(
    () =>
      buildQueryParams({
        page: paymentsPage,
        page_size: paymentsPageSize,
        ...paymentFilters,
        search: paymentFilters.search || undefined,
      }),
    [paymentFilters, paymentsPage, paymentsPageSize]
  );

  const transactionsQueryParams = useMemo(
    () =>
      buildQueryParams({
        page: transactionsPage,
        page_size: transactionsPageSize,
        ...transactionFilters,
        search: transactionFilters.search || undefined,
      }),
    [transactionFilters, transactionsPage, transactionsPageSize]
  );

  const {
    data: paymentsData,
    isLoading: isLoadingPayments,
    error: paymentsError,
  } = useGetPaymentsQuery(paymentsQueryParams);
  const {
    data: transactionsData,
    isLoading: isLoadingTransactions,
    error: transactionsError,
  } = useGetTransactionsQuery(transactionsQueryParams);
  const {
    data: expensesData,
    isLoading: isLoadingExpenses,
    error: expensesError,
  } = useGetExpensesQuery({
    page: expensesPage,
    page_size: expensesPageSize,
    ordering: '-date',
  });
  const {
    data: cashboxesData,
    isLoading: isLoadingCashboxes,
    error: cashboxesError,
  } = useGetCashboxesQuery({ page_size: 200 });
  const { data: salesData, error: salesError } = useGetSalesQuery({ page_size: 200 });
  const { data: purchasesData, error: purchasesError } = useGetPurchasesQuery({ page_size: 200 });

  // Ни один запрос страницы не разбирал error, поэтому при 500 бухгалтер видел
  // пустые таблицы («Прочих расходов пока нет») и делал вывод, что денег не
  // поступало. Пустой список и недоступный сервер — разные вещи.
  const loadError =
    paymentsError || transactionsError || expensesError || cashboxesError || salesError || purchasesError;
  const [createPayment, { isLoading: isCreating }] = useCreatePaymentMutation();
  const [createExpense, { isLoading: isCreatingExpense }] = useCreateExpenseMutation();

  const payments = getRows(paymentsData);
  const transactions = getRows(transactionsData);
  const expenses = getRows(expensesData);
  const cashboxes = getRows(cashboxesData);
  const sales = getRows(salesData);
  const purchases = getRows(purchasesData);
  const paymentsTotal = getTotal(paymentsData);
  const transactionsTotal = getTotal(transactionsData);
  const expensesTotal = getTotal(expensesData);
  const isSubmitting = isCreating || isCreatingExpense;

  const summary = useMemo(
    () =>
      payments.reduce(
        (acc, payment) => {
          const amount = Number(payment.amount || 0);
          if (payment.direction === 'in') {
            acc.income += amount;
          } else {
            acc.expense += amount;
          }
          return acc;
        },
        { income: 0, expense: 0 }
      ),
    [payments]
  );

  const handleCreate = async (values) => {
    try {
      if (documentType === 'expense') {
        await createExpense({
          date: values.date,
          cashbox: values.cashbox,
          method: values.method,
          amount: Number(values.amount || 0).toFixed(2),
          note: (values.note || '').trim(),
        }).unwrap();
        message.success('Расход добавлен');
        form.resetFields();
        form.setFieldsValue({ date: today(), method: 'cash', documentType: 'sale' });
        setDocumentType('sale');
        setIsModalOpen(false);
        return;
      }

      const payload = {
        date: values.date,
        cashbox: values.cashbox,
        direction: documentType === 'sale' ? 'in' : 'out',
        method: values.method,
        amount: Number(values.amount || 0).toFixed(2),
        note: values.note || '',
        ...(documentType === 'sale' ? { sale: values.document } : { purchase: values.document }),
      };

      await createPayment(payload).unwrap();
      message.success('Платеж создан');
      form.resetFields();
      form.setFieldsValue({ date: today(), method: 'cash', documentType: 'sale' });
      setDocumentType('sale');
      setIsModalOpen(false);
    } catch (error) {
      console.error('Create payment error:', error);
      if (error.data) {
        Object.entries(error.data).forEach(([field, errors]) => {
          message.error(`${field}: ${Array.isArray(errors) ? errors[0] : errors}`);
        });
      } else {
        message.error(
          documentType === 'expense'
            ? 'Ошибка при добавлении расхода'
            : 'Ошибка при создании платежа'
        );
      }
    }
  };

  const getDirectionClass = (direction) => (direction === 'in' ? styles.income : styles.expense);
  const getDirectionLabel = (direction) => (direction === 'in' ? 'Приход' : 'Расход');
  const getMethodLabel = (method) =>
    PAYMENT_METHOD_OPTIONS.find((option) => option.value === method)?.label || method;
  const getTransactionSource = (transaction) => {
    if (transaction.payment_id || transaction.payment) {
      return `Платеж #${transaction.payment_id || transaction.payment}`;
    }

    if (transaction.source_type === 'employee_salary') {
      return `Зарплата #${transaction.source_id}`;
    }

    if (transaction.source_type === 'sale_expense') {
      return `Расход продажи #${transaction.source_id}`;
    }

    return '-';
  };

  return (
    <div className={styles.container}>
      {loadError && (
        <Alert
          type="error"
          showIcon
          message="Не удалось загрузить финансовые данные"
          description={getApiErrorMessages(
            loadError,
            'Сервер не ответил. Показанные таблицы могут быть неполными — обновите страницу.'
          ).join(' ')}
        />
      )}

      <div className={styles.header}>
        <div className={styles.titleSection}>
          <Wallet className={styles.icon} />
          <h1 className={styles.title}>Платежи</h1>
        </div>
        <Button
          onClick={() => {
            setDocumentType('sale');
            form.resetFields();
            form.setFieldsValue({ date: today(), method: 'cash', documentType: 'sale' });
            setIsModalOpen(true);
          }}
        >
          <Plus size={20} />
          Добавить платеж
        </Button>
      </div>

      <div className={styles.summary}>
        <Card>
          <CardContent>
            <div className={styles.summaryGrid}>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Приход</span>
                <span className={`${styles.summaryValue} ${styles.income}`}>
                  +{summary.income.toLocaleString('ru-RU')} KGS
                </span>
              </div>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Расход</span>
                <span className={`${styles.summaryValue} ${styles.expense}`}>
                  -{summary.expense.toLocaleString('ru-RU')} KGS
                </span>
              </div>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Итого</span>
                <span className={styles.summaryValue}>
                  {(summary.income - summary.expense).toLocaleString('ru-RU')} KGS
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent>
          <div className={styles.filters}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
              <Input
                placeholder="Поиск по номеру или примечанию"
                value={paymentFilters.search}
                onChange={(event) => {
                  setPaymentsPage(1);
                  setPaymentFilters((prev) => ({ ...prev, search: event.target.value }));
                }}
              />
              <Select
                allowClear
                placeholder="Направление"
                value={paymentFilters.direction}
                onChange={(value) => {
                  setPaymentsPage(1);
                  setPaymentFilters((prev) => ({ ...prev, direction: value }));
                }}
                options={DIRECTION_OPTIONS}
              />
              <Select
                allowClear
                placeholder="Метод"
                value={paymentFilters.method}
                onChange={(value) => {
                  setPaymentsPage(1);
                  setPaymentFilters((prev) => ({ ...prev, method: value }));
                }}
                options={PAYMENT_METHOD_OPTIONS}
              />
              <Select
                allowClear
                placeholder="Касса"
                value={paymentFilters.cashbox}
                onChange={(value) => {
                  setPaymentsPage(1);
                  setPaymentFilters((prev) => ({ ...prev, cashbox: value }));
                }}
                options={cashboxes.map((cashbox) => ({ value: cashbox.id, label: cashbox.name }))}
              />
              <Input
                type="date"
                value={paymentFilters.date_from || ''}
                onChange={(event) => {
                  setPaymentsPage(1);
                  setPaymentFilters((prev) => ({ ...prev, date_from: event.target.value || undefined }));
                }}
              />
              <Input
                type="date"
                value={paymentFilters.date_to || ''}
                onChange={(event) => {
                  setPaymentsPage(1);
                  setPaymentFilters((prev) => ({ ...prev, date_to: event.target.value || undefined }));
                }}
              />
              <Select
                value={paymentFilters.ordering}
                onChange={(value) => {
                  setPaymentsPage(1);
                  setPaymentFilters((prev) => ({ ...prev, ordering: value }));
                }}
                options={[
                  { value: '-date', label: 'Сначала новые' },
                  { value: 'date', label: 'Сначала старые' },
                  { value: '-amount', label: 'Сумма по убыванию' },
                  { value: 'amount', label: 'Сумма по возрастанию' },
                ]}
              />
            </div>
          </div>

          {isLoadingPayments ? (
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
                      <th>Тип</th>
                      <th>Документ</th>
                      <th>Касса</th>
                      <th>Сумма</th>
                      <th>Метод</th>
                      <th>Примечание</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((payment) => (
                      <tr key={payment.id}>
                        <td>{new Date(payment.date).toLocaleDateString('ru-RU')}</td>
                        <td>
                          <span className={`${styles.typeBadge} ${getDirectionClass(payment.direction)}`}>
                            {getDirectionLabel(payment.direction)}
                          </span>
                        </td>
                        <td>{payment.sale_number || payment.purchase_number || '-'}</td>
                        <td>{payment.cashbox_name || '-'}</td>
                        <td className={getDirectionClass(payment.direction)}>
                          {payment.direction === 'in' ? '+' : '-'}
                          {Number(payment.amount || 0).toLocaleString('ru-RU')} KGS
                        </td>
                        <td>{getMethodLabel(payment.method)}</td>
                        <td className={styles.description}>{payment.note || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
                <Pagination
                  current={paymentsPage}
                  pageSize={paymentsPageSize}
                  total={paymentsTotal}
                  showSizeChanger
                  onChange={(nextPage, nextPageSize) => {
                    setPaymentsPage(nextPage);
                    setPaymentsPageSize(nextPageSize);
                  }}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <h2 style={{ marginTop: 0 }}>Прочие расходы</h2>
          {isLoadingExpenses ? (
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
                      <th>Касса</th>
                      <th>Сумма</th>
                      <th>Метод</th>
                      <th>Комментарий</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center' }}>
                          Прочих расходов пока нет
                        </td>
                      </tr>
                    ) : (
                      expenses.map((expense) => (
                        <tr key={expense.id}>
                          <td>{new Date(expense.date).toLocaleDateString('ru-RU')}</td>
                          <td>{expense.cashbox_name || '-'}</td>
                          <td className={styles.expense}>
                            -{Number(expense.amount || 0).toLocaleString('ru-RU')} KGS
                          </td>
                          <td>{getMethodLabel(expense.method)}</td>
                          <td className={styles.description}>{expense.note}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
                <Pagination
                  current={expensesPage}
                  pageSize={expensesPageSize}
                  total={expensesTotal}
                  showSizeChanger
                  onChange={(nextPage, nextPageSize) => {
                    setExpensesPage(nextPage);
                    setExpensesPageSize(nextPageSize);
                  }}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <div className={styles.filters}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
              <Input
                placeholder="Поиск по примечанию или документу"
                value={transactionFilters.search}
                onChange={(event) => {
                  setTransactionsPage(1);
                  setTransactionFilters((prev) => ({ ...prev, search: event.target.value }));
                }}
              />
              <Select
                allowClear
                placeholder="Направление"
                value={transactionFilters.direction}
                onChange={(value) => {
                  setTransactionsPage(1);
                  setTransactionFilters((prev) => ({ ...prev, direction: value }));
                }}
                options={DIRECTION_OPTIONS}
              />
              <Select
                allowClear
                placeholder="Источник"
                value={transactionFilters.source_type}
                onChange={(value) => {
                  setTransactionsPage(1);
                  setTransactionFilters((prev) => ({ ...prev, source_type: value }));
                }}
                options={TRANSACTION_SOURCE_OPTIONS}
              />
              <Select
                allowClear
                placeholder="Касса"
                value={transactionFilters.cashbox}
                onChange={(value) => {
                  setTransactionsPage(1);
                  setTransactionFilters((prev) => ({ ...prev, cashbox: value }));
                }}
                options={cashboxes.map((cashbox) => ({ value: cashbox.id, label: cashbox.name }))}
              />
              <Input
                type="date"
                value={transactionFilters.date_from || ''}
                onChange={(event) => {
                  setTransactionsPage(1);
                  setTransactionFilters((prev) => ({ ...prev, date_from: event.target.value || undefined }));
                }}
              />
              <Input
                type="date"
                value={transactionFilters.date_to || ''}
                onChange={(event) => {
                  setTransactionsPage(1);
                  setTransactionFilters((prev) => ({ ...prev, date_to: event.target.value || undefined }));
                }}
              />
              <Select
                value={transactionFilters.ordering}
                onChange={(value) => {
                  setTransactionsPage(1);
                  setTransactionFilters((prev) => ({ ...prev, ordering: value }));
                }}
                options={[
                  { value: '-date', label: 'Сначала новые' },
                  { value: 'date', label: 'Сначала старые' },
                  { value: '-amount', label: 'Сумма по убыванию' },
                  { value: 'amount', label: 'Сумма по возрастанию' },
                  { value: '-created_at', label: 'Недавно созданы' },
                ]}
              />
            </div>
          </div>

          {isLoadingTransactions ? (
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
                      <th>Тип</th>
                      <th>Касса</th>
                      <th>Источник</th>
                      <th>Сумма</th>
                      <th>Примечание</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((transaction) => (
                      <tr key={transaction.id}>
                        <td>{new Date(transaction.date).toLocaleDateString('ru-RU')}</td>
                        <td>{getDirectionLabel(transaction.direction)}</td>
                        <td>{transaction.cashbox_name || '-'}</td>
                        <td>{getTransactionSource(transaction)}</td>
                        <td className={getDirectionClass(transaction.direction)}>
                          {transaction.direction === 'in' ? '+' : '-'}
                          {Number(transaction.amount || 0).toLocaleString('ru-RU')} KGS
                        </td>
                        <td className={styles.description}>{transaction.note || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
                <Pagination
                  current={transactionsPage}
                  pageSize={transactionsPageSize}
                  total={transactionsTotal}
                  showSizeChanger
                  onChange={(nextPage, nextPageSize) => {
                    setTransactionsPage(nextPage);
                    setTransactionsPageSize(nextPageSize);
                  }}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Modal
        title={documentType === 'expense' ? 'Новый прочий расход' : 'Новый платеж'}
        open={isModalOpen}
        onCancel={() => {
          setIsModalOpen(false);
          setDocumentType('sale');
          form.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ date: today(), method: 'cash', documentType: 'sale' }}
          onFinish={handleCreate}
        >
          <Form.Item name="documentType" label="Документ">
            <Select
              disabled={isSubmitting}
              onChange={(value) => {
                setDocumentType(value);
                form.setFieldValue('document', undefined);
              }}
              options={[
                { value: 'sale', label: 'Оплата продажи' },
                { value: 'purchase', label: 'Оплата закупки' },
                { value: 'expense', label: 'Прочий расход' },
              ]}
            />
          </Form.Item>
          <Form.Item name="date" label="Дата" rules={[{ required: true, message: 'Выберите дату' }]}>
            <Input type="date" disabled={isSubmitting} />
          </Form.Item>
          <Form.Item name="cashbox" label="Касса" rules={[{ required: true, message: 'Выберите кассу' }]}>
            <Select
              loading={isLoadingCashboxes}
              disabled={isSubmitting}
              options={cashboxes.map((cashbox) => ({ value: cashbox.id, label: cashbox.name }))}
            />
          </Form.Item>
          {documentType !== 'expense' && (
            <Form.Item
              name="document"
              label={documentType === 'sale' ? 'Продажа' : 'Закупка'}
              rules={[{ required: true, message: 'Выберите документ' }]}
            >
              <Select
                disabled={isSubmitting}
                options={(documentType === 'sale' ? sales : purchases).map((document) => ({
                  value: document.id,
                  label: document.number || `#${document.id}`,
                }))}
              />
            </Form.Item>
          )}
          <Form.Item name="method" label="Метод" rules={[{ required: true, message: 'Выберите метод' }]}>
            <Select disabled={isSubmitting} options={PAYMENT_METHOD_OPTIONS} />
          </Form.Item>
          <Form.Item name="amount" label="Сумма" rules={[{ required: true, message: 'Введите сумму' }]}>
            <Input type="number" min="0.01" step="0.01" placeholder="Например 500.00" disabled={isSubmitting} />
          </Form.Item>
          <Form.Item
            name="note"
            label={documentType === 'expense' ? 'Комментарий' : 'Примечание'}
            rules={
              documentType === 'expense'
                ? [{ required: true, whitespace: true, message: 'Укажите назначение расхода' }]
                : []
            }
          >
            <Input
              placeholder={documentType === 'expense' ? 'Например: обед для команды' : 'Комментарий к платежу'}
              disabled={isSubmitting}
            />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={isSubmitting}>
            {documentType === 'expense' ? 'Добавить расход' : 'Создать платеж'}
          </Button>
        </Form>
      </Modal>
    </div>
  );
};

export default PaymentListPage;
