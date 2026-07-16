import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Form, Input, Select, Spin, message } from 'antd';
import { ArrowLeft } from 'lucide-react';
import { useGetCustomersSelectQuery } from '@/api/customerApi';
import {
  useGetUserByIdQuery,
  usePartialUpdateUserMutation,
  useSetUserPasswordMutation,
} from '@/api/userApi';
import { useDebounce } from '@/hooks/useDebounce';
import { PRICE_TYPE_OPTIONS } from '@/utils/pricing';
import styles from '@pages/users/UserForm.module.scss';

const roleOptions = [
  { value: 'manager', label: '\u041c\u0435\u043d\u0435\u0434\u0436\u0435\u0440' },
  { value: 'company_admin', label: '\u0410\u0434\u043c\u0438\u043d\u0438\u0441\u0442\u0440\u0430\u0442\u043e\u0440 \u043a\u043e\u043c\u043f\u0430\u043d\u0438\u0438' },
  { value: 'accountant', label: '\u0411\u0443\u0445\u0433\u0430\u043b\u0442\u0435\u0440' },
  { value: 'employee', label: '\u0421\u043e\u0442\u0440\u0443\u0434\u043d\u0438\u043a' },
  { value: 'driver', label: '\u0412\u043e\u0434\u0438\u0442\u0435\u043b\u044c' },
  { value: 'warehouse_worker', label: '\u041a\u043b\u0430\u0434\u043e\u0432\u0449\u0438\u043a' },
  { value: 'agent', label: '\u0410\u0433\u0435\u043d\u0442' },
  { value: 'cashier', label: '\u041a\u0430\u0441\u0441\u0438\u0440' },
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

const roleValues = new Set(roleOptions.map((option) => option.value));
const roleLabels = new Map(roleOptions.map((option) => [option.label, option.value]));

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

const getAssignedCustomers = (userData) => {
  const rawValues =
    userData?.assigned_customers ||
    userData?.customers?.results ||
    userData?.customers ||
    [];

  return Array.isArray(rawValues) ? rawValues.filter((item) => item && typeof item === 'object') : [];
};

const hasAgentFields = (userData) =>
  Boolean(
    userData?.agent_price_type ||
      userData?.agent_price_type_display ||
      userData?.assigned_customers_count ||
      getAssignedCustomerIds(userData).length ||
      getAssignedCustomers(userData).length
  );

const normalizeRole = (userData) => {
  const rawRole =
    userData?.role?.value ??
    userData?.role?.code ??
    userData?.role ??
    userData?.role_value ??
    userData?.role_code ??
    userData?.role_key ??
    userData?.role_display ??
    userData?.role_name;
  const normalizedRole = typeof rawRole === 'string' ? rawRole.trim() : rawRole;

  if (roleValues.has(normalizedRole)) {
    return normalizedRole;
  }

  if (roleLabels.has(normalizedRole)) {
    return roleLabels.get(normalizedRole);
  }

  return hasAgentFields(userData) ? 'agent' : normalizedRole;
};

const getCustomerOptionLabel = (customer) => {
  const name = customer?.name || customer?.full_name || customer?.legal_name;
  const phone = customer?.phone || customer?.phone_number || customer?.contact_phone;

  if (name && phone) {
    return `${name} (${phone})`;
  }

  return name || phone || customer?.email || `ID ${customer?.id}`;
};

const toCustomerOption = (customer) => {
  const value = normalizeId(customer?.value ?? customer?.id);

  if (value === undefined) {
    return null;
  }

  return {
    value,
    label: customer?.label || getCustomerOptionLabel(customer),
  };
};

const mergeSelectOptions = (current, next) => {
  const map = new Map(current.map((item) => [String(item.value), item]));

  next.forEach((item) => {
    if (item?.value !== undefined) {
      map.set(String(item.value), item);
    }
  });

  return Array.from(map.values());
};

const UserEditPage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [form] = Form.useForm();
  const [customerSearch, setCustomerSearch] = useState('');
  const debouncedCustomerSearch = useDebounce(customerSearch.trim(), 300);
  const [customerPage, setCustomerPage] = useState(1);
  const [customerOptions, setCustomerOptions] = useState([]);

  const { data: userData, isLoading: isLoadingUser } = useGetUserByIdQuery(id);
  const [updateUser, { isLoading: isUpdating }] = usePartialUpdateUserMutation();
  const [setUserPassword, { isLoading: isSettingPassword }] = useSetUserPasswordMutation();
  const watchedRole = Form.useWatch('role', form);
  const persistedRole = normalizeRole(userData);
  const selectedRole = watchedRole || form.getFieldValue('role') || persistedRole || 'manager';
  const isAgentRole = selectedRole === 'agent' || persistedRole === 'agent' || hasAgentFields(userData);
  const agentPriceOptions = useMemo(() => PRICE_TYPE_OPTIONS, []);
  const { data: customersData, isLoading: isLoadingCustomers } = useGetCustomersSelectQuery(
    {
      page: customerPage,
      page_size: 20,
      ...(debouncedCustomerSearch ? { search: debouncedCustomerSearch } : {}),
    },
    { skip: !isAgentRole }
  );
  const assignedCustomers = useMemo(() => getAssignedCustomers(userData), [userData]);
  const assignedCustomerOptions = useMemo(
    () => assignedCustomers.map(toCustomerOption).filter(Boolean),
    [assignedCustomers]
  );
  const hasMoreCustomers = Boolean(customersData?.next);

  useEffect(() => {
    setCustomerPage(1);
    setCustomerOptions(assignedCustomerOptions);
  }, [assignedCustomerOptions, debouncedCustomerSearch]);

  useEffect(() => {
    const nextOptions = toList(customersData).map(toCustomerOption).filter(Boolean);

    setCustomerOptions((prev) =>
      mergeSelectOptions(customerPage === 1 ? assignedCustomerOptions : prev, nextOptions)
    );
  }, [assignedCustomerOptions, customerPage, customersData]);

  useEffect(() => {
    if (!userData) {
      return;
    }

    form.setFieldsValue({
      name: `${userData.first_name || ''} ${userData.last_name || ''}`.trim(),
      email: userData.email,
      phone: userData.phone || '',
      role: normalizeRole(userData),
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

      message.success('\u041f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u0442\u0435\u043b\u044c \u0443\u0441\u043f\u0435\u0448\u043d\u043e \u043e\u0431\u043d\u043e\u0432\u043b\u0435\u043d');
      navigate('/users');
    } catch (error) {
      console.error('Update user error:', error);
      if (error?.data) {
        Object.entries(error.data).forEach(([field, messages]) => {
          message.error(`${field}: ${Array.isArray(messages) ? messages[0] : messages}`);
        });
      } else {
        message.error('\u041e\u0448\u0438\u0431\u043a\u0430 \u043f\u0440\u0438 \u043e\u0431\u043d\u043e\u0432\u043b\u0435\u043d\u0438\u0438 \u043f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u0442\u0435\u043b\u044f');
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
        <h1 className={styles.title}>{'\u0420\u0435\u0434\u0430\u043a\u0442\u0438\u0440\u043e\u0432\u0430\u0442\u044c \u043f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u0442\u0435\u043b\u044f'}</h1>
      </div>

      <Card title={<h2 className={styles.formTitle}>{'\u041e\u0441\u043d\u043e\u0432\u043d\u0430\u044f \u0438\u043d\u0444\u043e\u0440\u043c\u0430\u0446\u0438\u044f'}</h2>}>
        <Form form={form} onFinish={handleSubmit} layout="vertical" className={styles.form}>
          <div className={styles.formGrid}>
            <Form.Item
              name="name"
              label={'\u0418\u043c\u044f'}
              rules={[{ required: true, message: '\u041f\u043e\u0436\u0430\u043b\u0443\u0439\u0441\u0442\u0430, \u0432\u0432\u0435\u0434\u0438\u0442\u0435 \u0438\u043c\u044f' }]}
            >
              <Input placeholder={'\u0418\u0432\u0430\u043d \u0418\u0432\u0430\u043d\u043e\u0432'} />
            </Form.Item>

            <Form.Item
              name="email"
              label="Email"
              rules={[
                { required: true, message: '\u041f\u043e\u0436\u0430\u043b\u0443\u0439\u0441\u0442\u0430, \u0432\u0432\u0435\u0434\u0438\u0442\u0435 email' },
                { type: 'email', message: '\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u043a\u043e\u0440\u0440\u0435\u043a\u0442\u043d\u044b\u0439 email' },
              ]}
            >
              <Input placeholder="user@example.com" />
            </Form.Item>

            <Form.Item name="phone" label={'\u0422\u0435\u043b\u0435\u0444\u043e\u043d'}>
              <Input placeholder="+996 555 123 456" />
            </Form.Item>

            <Form.Item
              name="role"
              label={'\u0420\u043e\u043b\u044c'}
              rules={[{ required: true, message: '\u041f\u043e\u0436\u0430\u043b\u0443\u0439\u0441\u0442\u0430, \u0432\u044b\u0431\u0435\u0440\u0438\u0442\u0435 \u0440\u043e\u043b\u044c' }]}
            >
              <Select options={roleOptions} />
            </Form.Item>

            {isAgentRole && (
              <Form.Item
                name="agent_price_type"
                label={'\u0422\u0438\u043f \u0446\u0435\u043d\u044b \u0430\u0433\u0435\u043d\u0442\u0430'}
                rules={[{ required: true, message: '\u0412\u044b\u0431\u0435\u0440\u0438\u0442\u0435 \u0442\u0438\u043f \u0446\u0435\u043d\u044b \u0430\u0433\u0435\u043d\u0442\u0430' }]}
              >
                <Select options={agentPriceOptions} />
              </Form.Item>
            )}

            {isAgentRole && (
              <Form.Item
                name="assigned_customer_ids"
                label={'\u041a\u043b\u0438\u0435\u043d\u0442\u044b \u0430\u0433\u0435\u043d\u0442\u0430'}
                extra={'\u0412\u044b\u0431\u0440\u0430\u043d\u043d\u044b\u0435 \u043a\u043b\u0438\u0435\u043d\u0442\u044b \u0431\u0443\u0434\u0443\u0442 \u043f\u0440\u0438\u0432\u044f\u0437\u0430\u043d\u044b \u043a \u044d\u0442\u043e\u043c\u0443 \u0430\u0433\u0435\u043d\u0442\u0443. \u041e\u0441\u0442\u0430\u043b\u044c\u043d\u044b\u0435 \u0431\u0443\u0434\u0443\u0442 \u043e\u0442\u0432\u044f\u0437\u0430\u043d\u044b.'}
              >
                <Select
                  mode="multiple"
                  allowClear
                  showSearch
                  filterOption={false}
                  onSearch={setCustomerSearch}
                  onPopupScroll={(event) => {
                    if (!hasMoreCustomers || isLoadingCustomers) {
                      return;
                    }

                    const target = event.target;
                    const reachedBottom = target.scrollTop + target.clientHeight >= target.scrollHeight - 16;

                    if (reachedBottom) {
                      setCustomerPage((prev) => prev + 1);
                    }
                  }}
                  onSelect={(value, option) => {
                    setCustomerOptions((prev) => mergeSelectOptions(prev, [{ value, label: option?.label }]));
                  }}
                  loading={isLoadingCustomers}
                  placeholder={'\u0412\u044b\u0431\u0435\u0440\u0438\u0442\u0435 \u043a\u043b\u0438\u0435\u043d\u0442\u043e\u0432'}
                  options={customerOptions}
                />
              </Form.Item>
            )}

            <Form.Item
              name="password"
              label={'\u041d\u043e\u0432\u044b\u0439 \u043f\u0430\u0440\u043e\u043b\u044c (\u043e\u0441\u0442\u0430\u0432\u044c\u0442\u0435 \u043f\u0443\u0441\u0442\u044b\u043c, \u0435\u0441\u043b\u0438 \u043d\u0435 \u0445\u043e\u0442\u0438\u0442\u0435 \u043c\u0435\u043d\u044f\u0442\u044c)'}
              rules={[{ min: 8, message: '\u041f\u0430\u0440\u043e\u043b\u044c \u0434\u043e\u043b\u0436\u0435\u043d \u0441\u043e\u0434\u0435\u0440\u0436\u0430\u0442\u044c \u043c\u0438\u043d\u0438\u043c\u0443\u043c 8 \u0441\u0438\u043c\u0432\u043e\u043b\u043e\u0432' }]}
            >
              <Input.Password placeholder="********" />
            </Form.Item>

            <Form.Item
              name="password_confirm"
              label={'\u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u0435 \u043d\u043e\u0432\u044b\u0439 \u043f\u0430\u0440\u043e\u043b\u044c'}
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
                    return Promise.reject(new Error('\u041f\u0430\u0440\u043e\u043b\u0438 \u043d\u0435 \u0441\u043e\u0432\u043f\u0430\u0434\u0430\u044e\u0442'));
                  },
                }),
              ]}
            >
              <Input.Password placeholder="********" />
            </Form.Item>
          </div>

          <div className={styles.formActions}>
            <Button type="primary" htmlType="submit" loading={isUpdating || isSettingPassword}>
              {'\u0421\u043e\u0445\u0440\u0430\u043d\u0438\u0442\u044c'}
            </Button>
            <Button onClick={() => navigate('/users')} disabled={isUpdating || isSettingPassword}>
              {'\u041e\u0442\u043c\u0435\u043d\u0430'}
            </Button>
          </div>
        </Form>
      </Card>
    </div>
  );
};

export default UserEditPage;
