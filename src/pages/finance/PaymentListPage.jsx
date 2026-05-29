import { useMemo, useState } from 'react';
import { Button, Card, CardContent, Input } from '@/components/ui';
import { Form, Modal, Pagination, Select, Spin, message } from 'antd';
import { Filter, Plus, Wallet } from 'lucide-react';
import {
  useCreatePaymentMutation,
  useGetCashboxesQuery,
  useGetPaymentsQuery,
  useGetTransactionsQuery,
} from '@/api/financeApi';
import { useGetPurchasesQuery } from '@/api/purchaseApi';
import { useGetSalesQuery } from '@/api/saleApi';
import { getRows, getTotal } from '@/utils/apiList';
import styles from './PaymentListPage.module.scss';
const today = () => new Date().toISOString().split('T')[0];

const PaymentListPage = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [documentType, setDocumentType] = useState('sale');
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [paymentsPageSize, setPaymentsPageSize] = useState(20);
  const [transactionsPage, setTransactionsPage] = useState(1);
  const [transactionsPageSize, setTransactionsPageSize] = useState(20);
  const [form] = Form.useForm();
  const { data: paymentsData, isLoading: isLoadingPayments } = useGetPaymentsQuery({
    page: paymentsPage,
    page_size: paymentsPageSize,
  });
  const { data: transactionsData, isLoading: isLoadingTransactions } = useGetTransactionsQuery({
    page: transactionsPage,
    page_size: transactionsPageSize,
  });
  const { data: cashboxesData, isLoading: isLoadingCashboxes } = useGetCashboxesQuery({ page_size: 200 });
  const { data: salesData } = useGetSalesQuery({ page_size: 200 });
  const { data: purchasesData } = useGetPurchasesQuery({ page_size: 200 });
  const [createPayment, { isLoading: isCreating }] = useCreatePaymentMutation();

  const payments = getRows(paymentsData);
  const transactions = getRows(transactionsData);
  const cashboxes = getRows(cashboxesData);
  const sales = getRows(salesData);
  const purchases = getRows(purchasesData);
  const paymentsTotal = getTotal(paymentsData);
  const transactionsTotal = getTotal(transactionsData);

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
      form.setFieldsValue({ date: today(), method: 'cash' });
      setIsModalOpen(false);
    } catch (error) {
      console.error('Create payment error:', error);
      if (error.data) {
        Object.entries(error.data).forEach(([field, errors]) => {
          message.error(`${field}: ${Array.isArray(errors) ? errors[0] : errors}`);
        });
      } else {
        message.error('Ошибка при создании платежа');
      }
    }
  };

  const getDirectionClass = (direction) => (direction === 'in' ? styles.income : styles.expense);
  const getDirectionLabel = (direction) => (direction === 'in' ? 'Приход' : 'Расход');
  const getMethodLabel = (method) =>
    ({
      cash: 'Наличные',
      bank_transfer: 'Банковский перевод',
      card: 'Карта',
      other: 'Другое',
    }[method] || method);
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
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <Wallet className={styles.icon} />
          <h1 className={styles.title}>Платежи</h1>
        </div>
        <Button onClick={() => setIsModalOpen(true)}>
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
            <Button variant="outline" size="sm">
              <Filter size={16} />
              Платежи
            </Button>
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
          <div className={styles.filters}>
            <Button variant="outline" size="sm">
              <Filter size={16} />
              Финансовые операции
            </Button>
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
        title="Новый платеж"
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ date: today(), method: 'cash', documentType: 'sale' }}
          onFinish={handleCreate}
        >
          <Form.Item name="documentType" label="Документ">
            <Select
              disabled={isCreating}
              onChange={(value) => {
                setDocumentType(value);
                form.setFieldValue('document', undefined);
              }}
              options={[
                { value: 'sale', label: 'Оплата продажи' },
                { value: 'purchase', label: 'Оплата закупки' },
              ]}
            />
          </Form.Item>
          <Form.Item name="date" label="Дата" rules={[{ required: true, message: 'Выберите дату' }]}>
            <Input type="date" disabled={isCreating} />
          </Form.Item>
          <Form.Item name="cashbox" label="Касса" rules={[{ required: true, message: 'Выберите кассу' }]}>
            <Select
              loading={isLoadingCashboxes}
              disabled={isCreating}
              options={cashboxes.map((cashbox) => ({ value: cashbox.id, label: cashbox.name }))}
            />
          </Form.Item>
          <Form.Item name="document" label={documentType === 'sale' ? 'Продажа' : 'Закупка'} rules={[{ required: true, message: 'Выберите документ' }]}>
            <Select
              disabled={isCreating}
              options={(documentType === 'sale' ? sales : purchases).map((document) => ({
                value: document.id,
                label: document.number || `#${document.id}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="method" label="Метод" rules={[{ required: true, message: 'Выберите метод' }]}>
            <Select
              disabled={isCreating}
              options={[
                { value: 'cash', label: 'Наличные' },
                { value: 'bank_transfer', label: 'Банковский перевод' },
                { value: 'card', label: 'Карта' },
                { value: 'other', label: 'Другое' },
              ]}
            />
          </Form.Item>
          <Form.Item name="amount" label="Сумма" rules={[{ required: true, message: 'Введите сумму' }]}>
            <Input type="number" min="0.01" step="0.01" placeholder="Например 500.00" disabled={isCreating} />
          </Form.Item>
          <Form.Item name="note" label="Примечание">
            <Input placeholder="Комментарий к платежу" disabled={isCreating} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={isCreating}>
            Создать платеж
          </Button>
        </Form>
      </Modal>
    </div>
  );
};

export default PaymentListPage;
