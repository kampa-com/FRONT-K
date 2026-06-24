import { useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Form, Input, Select, Spin, message } from 'antd';
import { ArrowLeft } from 'lucide-react';
import { useGetCustomersSelectQuery } from '@/api/customerApi';
import {
  useGetUserByIdQuery,
  usePartialUpdateUserMutation,
  useSetUserPasswordMutation,
} from '@/api/userApi';
import { PRICE_TYPE_OPTIONS } from '@/utils/pricing';
import styles from '@pages/users/UserForm.module.scss';

const roleOptions = [
  { value: 'manager', label: 'Менеджер' },
  { value: 'company_admin', label: 'Администратор компании' },
  { value: 'accountant', label: 'Бухгалтер' },
  { value: 'employee', label: 'Сотрудник' },
  { value: 'driver', label: 'Водитель' },
  { value: 'warehouse_worker', label: 'Кладовщик' },
  { value: 'agent', label: 'Агент' },
];

const toList = (data) => {
  if (Array.isArray(data)) {
    return data;
  }

  if (Array.isArray(data?.results)) {
    return data.results;
  }

  if (Array.isArray(data?.customers)) {
    return data.customers;
  }

  if (Array.isArray(data?.customers?.results)) {
    return data.customers.results;
  }

  return [];
};

const normalizeId = (value) => {
  if (value === null || value === undefined || value === '') {
    return undefined;
  }

  if (typeof value === 'number') {
    return value;
  }

  if (typeof value === 'string' && /^\d+$/.test(value)) {
    return Number(value);
  }

  return value;
};

const getAssignedCustomerIds = (userData) => {
  const rawValues =
    userData?.assigned_customer_ids ||
    userData?.assigned_customers ||
    userData?.customers?.results ||
    userData?.customers ||
    [];

  if (!Array.isArray(rawValues)) {
    return [];
  }

  return rawValues
    .map((item) => normalizeId(typeof item === 'object' ? item?.id : item))
    .filter((value) => value !== undefined);
};

const getCustomerOptionLabel = (customer) => {
  const name = customer?.name || customer?.full_name || customer?.legal_name;
  const phone = customer?.phone || customer?.phone_number || customer?.contact_phone;

  if (name && phone) {
    return `${name} (${phone})`;
  }

  return name || phone || customer?.email || `ID ${customer?.id}`;
};

const UserEditPage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [form] = Form.useForm();

  const { data: userData, isLoading: isLoadingUser } = useGetUserByIdQuery(id);
  const [updateUser, { isLoading: isUpdating }] = usePartialUpdateUserMutation();
  const [setUserPassword, { isLoading: isSettingPassword }] = useSetUserPasswordMutation();
  const selectedRole = Form.useWatch('role', form) || userData?.role || 'manager';
  const shouldShowAgentPriceType = selectedRole === 'agent';
  const shouldShowAssignedCustomers = selectedRole === 'agent';
  const agentPriceOptions = useMemo(() => PRICE_TYPE_OPTIONS, []);
  const { data: customersData, isLoading: isLoadingCustomers } = useGetCustomersSelectQuery(
    { page_size: 1000 },
    { skip: !shouldShowAssignedCustomers }
  );
  const customerOptions = useMemo(
    () =>
      toList(customersData).map((customer) => ({
        value: normalizeId(customer.id),
        label: getCustomerOptionLabel(customer),
      })),
    [customersData]
  );

  useEffect(() => {
    if (!userData) {
      return;
    }

    form.setFieldsValue({
      name: `${userData.first_name || ''} ${userData.last_name || ''}`.trim(),
      email: userData.email,
      phone: userData.phone || '',
      role: userData.role,
      agent_price_type: userData.agent_price_type || 'standard',
      assigned_customer_ids: getAssignedCustomerIds(userData),
    });
  }, [userData, form]);

  const handleSubmit = async (values) => {
    try {
      const nameParts = values.name?.trim().split(' ') || [];
      const userUpdateData = {
        email: values.email,
        first_name: nameParts[0] || '',
        last_name: nameParts.slice(1).join(' ') || '',
        phone: values.phone,
        role: values.role,
        ...(values.role === 'agent'
          ? {
              agent_price_type: values.agent_price_type || 'standard',
              assigned_customer_ids: (values.assigned_customer_ids || [])
                .map(normalizeId)
                .filter((value) => value !== undefined),
            }
          : {}),
      };

      await updateUser({ id, ...userUpdateData }).unwrap();

      if (values.password) {
        await setUserPassword({
          id,
          new_password: values.password,
          new_password_confirm: values.password_confirm,
        }).unwrap();
      }

      message.success('Пользователь успешно обновлен');
      navigate('/users');
    } catch (error) {
      console.error('Update user error:', error);
      if (error?.data) {
        Object.entries(error.data).forEach(([field, messages]) => {
          message.error(`${field}: ${Array.isArray(messages) ? messages[0] : messages}`);
        });
      } else {
        message.error('Ошибка при обновлении пользователя');
      }
    }
  };

  if (isLoadingUser) {
    return (
      <div className={styles.container}>
        <div style={{ textAlign: 'center', padding: '100px' }}>
          <Spin size="large" />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Button type="text" icon={<ArrowLeft />} onClick={() => navigate(-1)} />
        <h1 className={styles.title}>Редактировать пользователя</h1>
      </div>

      <Card title={<h2 className={styles.formTitle}>Основная информация</h2>}>
        <Form form={form} onFinish={handleSubmit} layout="vertical" className={styles.form}>
          <div className={styles.formGrid}>
            <Form.Item
              name="name"
              label="Имя"
              rules={[{ required: true, message: 'Пожалуйста, введите имя' }]}
            >
              <Input placeholder="Иван Иванов" />
            </Form.Item>

            <Form.Item
              name="email"
              label="Email"
              rules={[
                { required: true, message: 'Пожалуйста, введите email' },
                { type: 'email', message: 'Введите корректный email' },
              ]}
            >
              <Input placeholder="user@example.com" />
            </Form.Item>

            <Form.Item name="phone" label="Телефон">
              <Input placeholder="+996 555 123 456" />
            </Form.Item>

            <Form.Item
              name="role"
              label="Роль"
              rules={[{ required: true, message: 'Пожалуйста, выберите роль' }]}
            >
              <Select options={roleOptions} />
            </Form.Item>

            {shouldShowAgentPriceType && (
              <Form.Item
                name="agent_price_type"
                label="Тип цены агента"
                rules={[{ required: true, message: 'Выберите тип цены агента' }]}
              >
                <Select options={agentPriceOptions} />
              </Form.Item>
            )}

            {shouldShowAssignedCustomers && (
              <Form.Item
                name="assigned_customer_ids"
                label="Клиенты агента"
                extra="Выбранные клиенты будут привязаны к этому агенту. Остальные будут отвязаны."
              >
                <Select
                  mode="multiple"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  loading={isLoadingCustomers}
                  placeholder="Выберите клиентов"
                  options={customerOptions}
                />
              </Form.Item>
            )}

            <Form.Item
              name="password"
              label="Новый пароль (оставьте пустым, если не хотите менять)"
              rules={[{ min: 8, message: 'Пароль должен содержать минимум 8 символов' }]}
            >
              <Input.Password placeholder="********" />
            </Form.Item>

            <Form.Item
              name="password_confirm"
              label="Подтвердите новый пароль"
              dependencies={['password']}
              rules={[
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (!value && !getFieldValue('password')) {
                      return Promise.resolve();
                    }
                    if (!value || getFieldValue('password') === value) {
                      return Promise.resolve();
                    }
                    return Promise.reject(new Error('Пароли не совпадают'));
                  },
                }),
              ]}
            >
              <Input.Password placeholder="********" />
            </Form.Item>
          </div>

          <div className={styles.formActions}>
            <Button type="primary" htmlType="submit" loading={isUpdating || isSettingPassword}>
              Сохранить
            </Button>
            <Button onClick={() => navigate('/users')} disabled={isUpdating || isSettingPassword}>
              Отмена
            </Button>
          </div>
        </Form>
      </Card>
    </div>
  );
};

export default UserEditPage;
