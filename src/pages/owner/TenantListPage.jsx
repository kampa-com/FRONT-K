import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Drawer, Empty, Form, Modal, Popconfirm, Spin, Table, Tag, Tooltip, message } from 'antd';
import { BarChart3, Building2, Key, LogIn, Edit3, Plus, Users as UsersIcon } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui';
import {
  useBlockTenantMutation,
  useCreateTenantMutation,
  useGetTenantAnalyticsQuery,
  useGetTenantUsersQuery,
  useGetTenantsQuery,
  useGetTenantsSummaryQuery,
  useImpersonateTenantUserMutation,
  useResetTenantUserPasswordMutation,
  useUnblockTenantMutation,
  useUpdateSupportNotesMutation,
} from '@/api/tenantApi';
import { setCredentials } from '@/store/slices/authSlice';
import { getRows } from '@/utils/apiList';
import styles from './TenantListPage.module.scss';

const formatMoney = (value) => `${Number(value ?? 0).toFixed(2)}`;


/**
 * Внутренний компонент Drawer для детальной аналитики компании
 */
const TenantAnalyticsDrawer = ({ tenant, open, onClose }) => {
  const { data: analytics, isLoading } = useGetTenantAnalyticsQuery(tenant?.id, {
    skip: !tenant?.id || !open,
  });

  const recentSalesColumns = [
    { title: 'Номер', dataIndex: 'number', key: 'number' },
    { title: 'Дата', dataIndex: 'date', key: 'date' },
    { title: 'Сумма', dataIndex: 'total_amount', key: 'total_amount', align: 'right', render: formatMoney },
    {
      title: 'Статус',
      dataIndex: 'status',
      key: 'status',
      render: (st) => (st === 'completed' ? <Tag color="green">Завершено</Tag> : <Tag color="orange">{st}</Tag>),
    },
  ];

  return (
    <Drawer
      title={`Аналитика компании «${tenant?.name || ''}»`}
      width={640}
      open={open}
      onClose={onClose}
    >
      {isLoading ? (
        <div className={styles.loader}>
          <Spin />
        </div>
      ) : analytics ? (
        <div>
          <div className={styles.analyticsGrid}>
            <div className={styles.analyticsCard}>
              <span className={styles.analyticsLabel}>Выручка всего</span>
              <span className={styles.analyticsValue}>{formatMoney(analytics.revenue_total)}</span>
            </div>
            <div className={styles.analyticsCard}>
              <span className={styles.analyticsLabel}>Всего продаж</span>
              <span className={styles.analyticsValue}>{analytics.sales_count}</span>
            </div>
            <div className={styles.analyticsCard}>
              <span className={styles.analyticsLabel}>Продаж проведено</span>
              <span className={styles.analyticsValue} style={{ color: 'var(--success)' }}>
                {analytics.sales_completed_count}
              </span>
            </div>
            <div className={styles.analyticsCard}>
              <span className={styles.analyticsLabel}>Черновиков</span>
              <span className={styles.analyticsValue} style={{ color: 'var(--warning)' }}>
                {analytics.sales_draft_count}
              </span>
            </div>
            <div className={styles.analyticsCard}>
              <span className={styles.analyticsLabel}>Товаров</span>
              <span className={styles.analyticsValue}>{analytics.products_count}</span>
            </div>
            <div className={styles.analyticsCard}>
              <span className={styles.analyticsLabel}>Складов</span>
              <span className={styles.analyticsValue}>{analytics.warehouses_count}</span>
            </div>
            <div className={styles.analyticsCard}>
              <span className={styles.analyticsLabel}>Сотрудников</span>
              <span className={styles.analyticsValue}>{analytics.staff_count}</span>
            </div>
            <div className={styles.analyticsCard}>
              <span className={styles.analyticsLabel}>Ошибок системы</span>
              <span
                className={styles.analyticsValue}
                style={{ color: analytics.unresolved_errors_count > 0 ? 'var(--danger)' : 'var(--success)' }}
              >
                {analytics.unresolved_errors_count}
              </span>
            </div>
          </div>

          <h4 style={{ marginTop: 24, marginBottom: 12 }}>Последние продажи</h4>
          <Table
            rowKey="id"
            columns={recentSalesColumns}
            dataSource={analytics.recent_sales || []}
            pagination={false}
            size="small"
            locale={{ emptyText: <Empty description="Продаж пока нет" /> }}
          />
        </div>
      ) : (
        <Empty description="Данные аналитики недоступны" />
      )}
    </Drawer>
  );
};

/**
 * Внутренний компонент Drawer для управления пользователями компании
 */
const TenantUsersDrawer = ({ tenant, open, onClose }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [resetUser, setResetUser] = useState(null);
  const [passwordForm] = Form.useForm();

  const { data: users, isLoading } = useGetTenantUsersQuery(tenant?.id, {
    skip: !tenant?.id || !open,
  });

  const [resetPassword, { isLoading: isResetting }] = useResetTenantUserPasswordMutation();
  const [impersonateUser, { isLoading: isImpersonating }] = useImpersonateTenantUserMutation();

  const handleResetPasswordSubmit = async (values) => {
    if (!resetUser || !tenant) return;
    try {
      const res = await resetPassword({
        tenantId: tenant.id,
        userId: resetUser.id,
        newPassword: values.new_password,
      }).unwrap();

      message.success(res?.detail || `Пароль для ${resetUser.email} успешно обновлён`);
      setResetUser(null);
      passwordForm.resetFields();
    } catch (error) {
      message.error(error?.data?.detail || 'Не удалось сбросить пароль');
    }
  };

  const handleImpersonate = async (user) => {
    if (!tenant) return;
    try {
      const res = await impersonateUser({
        tenantId: tenant.id,
        userId: user.id,
      }).unwrap();

      // Без проверки в localStorage ложилась строка "undefined", сессия
      // считалась живой и приложение зацикливалось на `Bearer undefined`.
      if (!res?.access || !res?.refresh) {
        message.error('Сервер не вернул токены — вход от имени клиента отменён');
        return;
      }

      dispatch(
        setCredentials({
          user: res.user,
          accessToken: res.access,
          refreshToken: res.refresh,
        })
      );

      message.success(res.detail || `Выполнен вход под пользователем ${user.full_name || user.email}`);
      onClose();
      navigate('/');
    } catch (error) {
      message.error(error?.data?.detail || 'Не удалось выполнить вход от имени клиента');
    }
  };

  const columns = [
    {
      title: 'ФИО',
      dataIndex: 'full_name',
      key: 'full_name',
      render: (name, u) => (
        <div>
          <div style={{ fontWeight: 600 }}>{name || `${u.first_name || ''} ${u.last_name || ''}`}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{u.email}</div>
        </div>
      ),
    },
    {
      title: 'Роль',
      dataIndex: 'role_display',
      key: 'role_display',
      render: (roleDisplay, u) => <Tag color="blue">{roleDisplay || u.role}</Tag>,
    },
    {
      title: 'Телефон',
      dataIndex: 'phone',
      key: 'phone',
      render: (phone) => phone || '—',
    },
    {
      title: 'Статус',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (active) => (active ? <Tag color="green">Активен</Tag> : <Tag color="red">Заблокирован</Tag>),
    },
    {
      title: 'Действия',
      key: 'actions',
      render: (_, u) => (
        <div style={{ display: 'flex', gap: 6 }}>
          <Tooltip title="Сбросить пароль">
            <Button
              variant="outline"
              size="sm"
              icon={<Key size={14} />}
              onClick={() => {
                setResetUser(u);
                passwordForm.resetFields();
              }}
            />
          </Tooltip>
          <Tooltip title="Войти от имени (Impersonate)">
            <Button
              variant="secondary"
              size="sm"
              icon={<LogIn size={14} />}
              loading={isImpersonating}
              onClick={() => handleImpersonate(u)}
            >
              Войти
            </Button>
          </Tooltip>
        </div>
      ),
    },
  ];

  return (
    <>
      <Drawer
        title={`Сотрудники компании «${tenant?.name || ''}»`}
        width={720}
        open={open}
        onClose={onClose}
      >
        {isLoading ? (
          <div className={styles.loader}>
            <Spin />
          </div>
        ) : (
          <Table
            rowKey="id"
            columns={columns}
            dataSource={users || []}
            pagination={false}
            size="small"
            locale={{ emptyText: <Empty description="Пользователи не найдены" /> }}
          />
        )}
      </Drawer>

      <Modal
        title={`Новый пароль для ${resetUser?.email || ''}`}
        open={!!resetUser}
        onCancel={() => setResetUser(null)}
        onOk={() => passwordForm.submit()}
        okText="Обновить пароль"
        cancelText="Отмена"
        confirmLoading={isResetting}
        destroyOnHidden
      >
        <Form form={passwordForm} layout="vertical" onFinish={handleResetPasswordSubmit}>
          <Form.Item
            name="new_password"
            label="Новый пароль"
            rules={[
              { required: true, message: 'Введите новый пароль' },
              { min: 6, message: 'Минимум 6 символов' },
            ]}
          >
            <Input.Password placeholder="Введите новый пароль" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

/**
 * Панель владельца сервиса: компании-клиенты, которые платят за KAMPA.
 */
const TenantListPage = () => {
  const [search, setSearch] = useState('');
  const [isCreateOpen, setCreateOpen] = useState(false);
  const [notesTenant, setNotesTenant] = useState(null);
  const [analyticsTenant, setAnalyticsTenant] = useState(null);
  const [usersTenant, setUsersTenant] = useState(null);

  const [form] = Form.useForm();
  const [notesForm] = Form.useForm();

  const { data, isLoading, isError } = useGetTenantsQuery(
    search ? { search } : undefined
  );
  const { data: summary } = useGetTenantsSummaryQuery();

  const [createTenant, { isLoading: isCreating }] = useCreateTenantMutation();
  const [blockTenant] = useBlockTenantMutation();
  const [unblockTenant] = useUnblockTenantMutation();
  const [updateSupportNotes, { isLoading: isUpdatingNotes }] = useUpdateSupportNotesMutation();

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

  const handleSaveSupportNotes = async (values) => {
    if (!notesTenant) return;
    try {
      await updateSupportNotes({
        id: notesTenant.id,
        support_notes: values.support_notes,
      }).unwrap();
      message.success('Заметки техподдержки успешно обновлены');
      setNotesTenant(null);
      notesForm.resetFields();
    } catch (error) {
      message.error(error?.data?.detail || 'Не удалось обновить заметки');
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
      title: 'Заметки техподдержки',
      dataIndex: 'support_notes',
      key: 'support_notes',
      render: (notes, tenant) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Tag
            color={notes ? 'purple' : 'default'}
            className={styles.notesTag}
            onClick={() => {
              setNotesTenant(tenant);
              notesForm.setFieldsValue({ support_notes: tenant.support_notes || '' });
            }}
          >
            {notes || 'Добавить заметку...'}
          </Tag>
          <Tooltip title="Редактировать заметки">
            <Button
              variant="outline"
              size="sm"
              icon={<Edit3 size={12} />}
              onClick={() => {
                setNotesTenant(tenant);
                notesForm.setFieldsValue({ support_notes: tenant.support_notes || '' });
              }}
            />
          </Tooltip>
        </div>
      ),
    },
    {
      title: 'Статус',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (isActive) =>
        isActive ? <Tag color="green">Активна</Tag> : <Tag color="red">Отключена</Tag>,
    },
    {
      title: 'Действия',
      key: 'actions',
      render: (_, tenant) => (
        <div className={styles.actionGroup}>
          <Tooltip title="Сотрудники и вход под клиентом">
            <Button
              variant="secondary"
              size="sm"
              icon={<UsersIcon size={14} />}
              onClick={() => setUsersTenant(tenant)}
            >
              Люди
            </Button>
          </Tooltip>

          <Tooltip title="Детальная аналитика компании">
            <Button
              variant="secondary"
              size="sm"
              icon={<BarChart3 size={14} />}
              onClick={() => setAnalyticsTenant(tenant)}
            >
              Отчет
            </Button>
          </Tooltip>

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
        </div>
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

      {/* Модальное окно создания компании */}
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
          <Form.Item name="support_notes">
            <Input.TextArea placeholder="Заметки техподдержки (необязательно)" rows={2} />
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

      {/* Модальное окно изменения заметок техподдержки */}
      <Modal
        title={`Заметки техподдержки по «${notesTenant?.name || ''}»`}
        open={!!notesTenant}
        onCancel={() => setNotesTenant(null)}
        onOk={() => notesForm.submit()}
        okText="Сохранить"
        cancelText="Отмена"
        confirmLoading={isUpdatingNotes}
        destroyOnHidden
      >
        <Form form={notesForm} layout="vertical" onFinish={handleSaveSupportNotes}>
          <Form.Item name="support_notes" label="Заметки / договоренности / настройки">
            <Input.TextArea
              rows={4}
              placeholder="Например: Клиенту выдана скидка. Настроен принтер Xprinter."
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Drawers Аналитики и Пользователей */}
      <TenantAnalyticsDrawer
        tenant={analyticsTenant}
        open={!!analyticsTenant}
        onClose={() => setAnalyticsTenant(null)}
      />

      <TenantUsersDrawer
        tenant={usersTenant}
        open={!!usersTenant}
        onClose={() => setUsersTenant(null)}
      />
    </div>
  );
};

export default TenantListPage;
