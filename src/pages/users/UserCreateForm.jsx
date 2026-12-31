import { useMemo } from 'react';
import { Alert, Button, Form, Input, Select, message } from 'antd';
import { useCreateUserMutation } from '@/api/userApi';
import { getApiErrorMessages } from '@/utils/apiError';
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
  { value: 'cashier', label: 'Кассир' },
];

/** Форма нового сотрудника: общая для страницы и окна из меню «Создать». */
const UserCreateForm = ({ onSuccess, onCancel }) => {
  const [form] = Form.useForm();
  const [createUser, { isLoading }] = useCreateUserMutation();
  const selectedRole = Form.useWatch('role', form) || 'manager';
  const shouldShowAgentPriceType = selectedRole === 'agent';
  const agentPriceOptions = useMemo(() => PRICE_TYPE_OPTIONS, []);

  const handleSubmit = async (values) => {
    try {
      const userData = {
        email: values.email,
        password: values.password,
        first_name: values.first_name || '',
        last_name: values.last_name || '',
        phone: values.phone,
        role: values.role,
        ...(values.role === 'agent'
          ? { agent_price_type: values.agent_price_type || 'standard' }
          : {}),
      };

      await createUser(userData).unwrap();
      message.success('Сотрудник создан');
      onSuccess();
    } catch (error) {
      console.error('Create user error:', error);
      // Ошибку поля показываем под самим полем, остальное — сообщением.
      const fields = Object.entries(error?.data && typeof error.data === 'object' ? error.data : {})
        .filter(([name]) => form.getFieldInstance(name))
        .map(([name, errors]) => ({ name, errors: [].concat(errors) }));
      if (fields.length) {
        form.setFields(fields);
        form.scrollToField(fields[0].name);
      } else {
        getApiErrorMessages(error, 'Не удалось создать сотрудника').forEach((text) => message.error(text));
      }
    }
  };

  return (
    <Form
      form={form}
      onFinish={handleSubmit}
      layout="vertical"
      className={styles.form}
      initialValues={{ role: 'manager', agent_price_type: 'standard' }}
    >
      <div className={styles.formGrid}>
        <Form.Item
          name="first_name"
          label="Имя"
          rules={[{ required: true, message: 'Пожалуйста, введите имя' }]}
        >
          <Input placeholder="Иван" />
        </Form.Item>

        <Form.Item
          name="last_name"
          label="Фамилия"
          rules={[{ required: true, message: 'Пожалуйста, введите фамилию' }]}
        >
          <Input placeholder="Иванов" />
        </Form.Item>

        <Form.Item
          name="email"
          label="Email"
          rules={[
            { required: true, message: 'Пожалуйста, введите email' },
            { type: 'email', message: 'Введите корректный email' },
          ]}
        >
          <Input placeholder="user@example.com" autoComplete="off" />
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

        <Form.Item
          name="password"
          label="Пароль"
          rules={[
            { required: true, message: 'Пожалуйста, введите пароль' },
            { min: 8, message: 'Пароль должен содержать минимум 8 символов' },
          ]}
        >
          <Input.Password placeholder="********" autoComplete="new-password" />
        </Form.Item>

        <Form.Item
          name="password_confirm"
          label="Подтвердите пароль"
          dependencies={['password']}
          rules={[
            { required: true, message: 'Пожалуйста, подтвердите пароль' },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (!value || getFieldValue('password') === value) {
                  return Promise.resolve();
                }
                return Promise.reject(new Error('Пароли не совпадают'));
              },
            }),
          ]}
        >
          <Input.Password placeholder="********" autoComplete="new-password" />
        </Form.Item>
      </div>

      {shouldShowAgentPriceType && (
        <Alert
          type="info"
          showIcon
          message="Клиентов можно назначить после создания агента"
          description="Сначала создайте агента, затем откройте его редактирование и выберите клиентов в поле назначения."
          style={{ marginBottom: 16 }}
        />
      )}

      <div className={styles.formActions}>
        <Button type="primary" htmlType="submit" loading={isLoading}>
          Сохранить
        </Button>
        <Button onClick={onCancel} disabled={isLoading}>
          Отмена
        </Button>
      </div>
    </Form>
  );
};

export default UserCreateForm;
