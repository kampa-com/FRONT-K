import { useState } from 'react';
import { Button, Card, CardContent, Input } from '@/components/ui';
import { Form, Modal, Select, Spin, Switch, message } from 'antd';
import { Wallet, Plus } from 'lucide-react';
import {
  useCreateCashboxMutation,
  useGetCashboxesQuery,
} from '@/api/financeApi';
import styles from './CashboxListPage.module.scss';

const toList = (data) => (Array.isArray(data) ? data : data?.results || []);

const CashboxListPage = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form] = Form.useForm();
  const { data, isLoading, error } = useGetCashboxesQuery();
  const [createCashbox, { isLoading: isCreating }] = useCreateCashboxMutation();
  const cashboxes = toList(data);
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

  if (error) {
    message.error('Ошибка при загрузке касс');
  }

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
            <span className={styles.totalValue}>{totalBalance.toLocaleString('ru-RU')} KGS</span>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '50px' }}>
          <Spin size="large" />
        </div>
      ) : (
        <div className={styles.cashboxGrid}>
          {cashboxes.map((cashbox) => (
            <Card key={cashbox.id} className={styles.cashboxCard}>
              <CardContent>
                <div className={styles.cashboxHeader}>
                  <h3 className={styles.cashboxName}>{cashbox.name}</h3>
                  <span className={styles.cashboxBalance}>
                    {Number(cashbox.balance || 0).toLocaleString('ru-RU')} {cashbox.currency || 'KGS'}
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
      )}

      <Modal
        title="Новая касса"
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        destroyOnClose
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
