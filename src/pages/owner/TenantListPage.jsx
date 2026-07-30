import { useState } from 'react';
import { Empty, Form, Modal, Popconfirm, Spin, Table, Tag, message } from 'antd';
import { Building2, Plus } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui';
import {
  useBlockTenantMutation,
  useCreateTenantMutation,
  useGetTenantsQuery,
  useGetTenantsSummaryQuery,
  useUnblockTenantMutation,
} from '@/api/tenantApi';
import { getRows } from '@/utils/apiList';
import styles from './TenantListPage.module.scss';

const formatMoney = (value) => `${Number(value ?? 0).toFixed(2)}`;

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString('ru-RU') : '—';

/**
 * Панель владельца сервиса: компании-клиенты, которые платят за KAMPA.
 *
 * Саморегистрации нет — заявки приходят со стороны, аккаунт клиенту заводим здесь.
 * Отсюда же отключаем доступ тем, кто перестал платить.
 */
const TenantListPage = () => {
  const [search, setSearch] = useState('');
  const [isCreateOpen, setCreateOpen] = useState(false);
  const [form] = Form.useForm();

  const { data, isLoading, isError } = useGetTenantsQuery(
    search ? { search } : undefined
  );
  const { data: summary } = useGetTenantsSummaryQuery();

  const [createTenant, { isLoading: isCreating }] = useCreateTenantMutation();
  const [blockTenant] = useBlockTenantMutation();
  const [unblockTenant] = useUnblockTenantMutation();

  const tenants = getRows(data);

  const handleToggleAccess = async (tenant) => {
    const action = tenant.is_active ? blockTenant : unblockTenant;
    try {
      await action(tenant.id).unwrap();
      message.success(
        tenant.is_active
          ? `Доступ компании «${tenant.name}» отключён`
          : `Доступ компании «${tenant.name}» восстановлен`
      );
    } catch (error) {
      message.error(error?.data?.detail || 'Не удалось изменить доступ');
    }
  };

  const handleCreate = async (values) => {
    try {
      await createTenant(values).unwrap();
      message.success(`Компания «${values.name}» создана — владелец может входить`);
      setCreateOpen(false);
      form.resetFields();
    } catch (error) {
      const data = error?.data || {};
      const firstError =
        data.owner_email?.[0] || data.owner_password?.[0] || data.name?.[0] || data.detail;
      message.error(firstError || 'Не удалось создать компанию');
    }
  };

  const columns = [
    {
      title: 'Компания',
      dataIndex: 'name',
      key: 'name',
      render: (name, tenant) => (
        <div className={styles.nameCell}>
          <span className={styles.name}>{name}</span>
          {tenant.inn ? <span className={styles.muted}>ИНН {tenant.inn}</span> : null}
        </div>
      ),
    },
    {
      title: 'Владелец',
      dataIndex: 'owner',
      key: 'owner',
      render: (owner) =>
        owner ? (
          <div className={styles.nameCell}>
            <span>{owner.full_name}</span>
            <span className={styles.muted}>{owner.email}</span>
          </div>
        ) : (
          <span className={styles.muted}>—</span>
        ),
    },
    { title: 'Сотрудников', dataIndex: 'staff_count', key: 'staff_count', align: 'right' },
    { title: 'Товаров', dataIndex: 'products_count', key: 'products_count', align: 'right' },
    { title: 'Продаж', dataIndex: 'sales_count', key: 'sales_count', align: 'right' },
    {
      title: 'Выручка',
      dataIndex: 'revenue',
      key: 'revenue',
      align: 'right',
      render: formatMoney,
    },
    {
      title: 'Последняя продажа',
      dataIndex: 'last_sale_at',
      key: 'last_sale_at',
      render: formatDate,
    },
    {
      title: 'Статус',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (isActive) =>
        isActive ? <Tag color="green">Активна</Tag> : <Tag color="red">Отключена</Tag>,
    },
    {
      title: '',
      key: 'actions',
      render: (_, tenant) => (
        <Popconfirm
          title={tenant.is_active ? 'Отключить доступ?' : 'Вернуть доступ?'}
          description={
            tenant.is_active
              ? 'Сотрудники компании не смогут войти в систему.'
              : 'Сотрудники компании снова смогут работать.'
          }
          okText="Да"
          cancelText="Отмена"
          onConfirm={() => handleToggleAccess(tenant)}
        >
          <Button variant="secondary" size="sm" danger={tenant.is_active}>
            {tenant.is_active ? 'Отключить' : 'Включить'}
          </Button>
        </Popconfirm>
      ),
    },
  ];

  if (isError) {
    return (
      <Card>
        <Empty description="Не удалось загрузить список компаний" />
      </Card>
    );
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.titleSection}>
          <Building2 size={24} className={styles.icon} />
          <h1 className={styles.title}>Клиенты сервиса</h1>
        </div>

        <Button
          variant="primary"
          icon={<Plus size={16} />}
          onClick={() => setCreateOpen(true)}
          className={styles.addButton}
        >
          Новая компания
        </Button>
      </header>

      <div className={styles.stats}>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Всего компаний</span>
          <strong className={styles.statValue}>{summary?.companies_total ?? '—'}</strong>
        </Card>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Активных</span>
          <strong className={styles.statValue}>{summary?.companies_active ?? '—'}</strong>
        </Card>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Отключённых</span>
          <strong className={styles.statValue}>{summary?.companies_blocked ?? '—'}</strong>
        </Card>
      </div>

      <Card>
        <Input
          label="Поиск"
          placeholder="Название, ИНН, телефон или email"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className={styles.search}
        />

        {isLoading ? (
          <div className={styles.loader}>
            <Spin />
          </div>
        ) : (
          <Table
            rowKey="id"
            columns={columns}
            dataSource={tenants}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: <Empty description="Компаний пока нет" /> }}
          />
        )}
      </Card>

      <Modal
        title="Новая компания"
        open={isCreateOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
        okText="Создать"
        cancelText="Отмена"
        confirmLoading={isCreating}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={handleCreate} preserve={false}>
          <h4 className={styles.formSection}>Компания</h4>
          <Form.Item
            name="name"
            rules={[{ required: true, message: 'Введите название компании' }]}
          >
            <Input placeholder="Название" />
          </Form.Item>
          <Form.Item name="inn">
            <Input placeholder="ИНН (необязательно)" />
          </Form.Item>
          <Form.Item name="phone">
            <Input placeholder="Телефон (необязательно)" />
          </Form.Item>

          <h4 className={styles.formSection}>Владелец — он будет входить в систему</h4>
          <Form.Item
            name="owner_first_name"
            rules={[{ required: true, message: 'Введите имя владельца' }]}
          >
            <Input placeholder="Имя" />
          </Form.Item>
          <Form.Item name="owner_last_name">
            <Input placeholder="Фамилия (необязательно)" />
          </Form.Item>
          <Form.Item
            name="owner_email"
            rules={[
              { required: true, message: 'Введите email владельца' },
              { type: 'email', message: 'Некорректный email' },
            ]}
          >
            <Input placeholder="Email — логин для входа" />
          </Form.Item>
          <Form.Item
            name="owner_password"
            rules={[
              { required: true, message: 'Введите пароль' },
              { min: 6, message: 'Минимум 6 символов' },
            ]}
          >
            <Input.Password placeholder="Пароль" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default TenantListPage;
