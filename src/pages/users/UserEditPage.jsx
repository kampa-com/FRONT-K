import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Form, Input, Select, message, Spin } from 'antd';
import { ArrowLeft } from 'lucide-react';
import {
  useGetUserByIdQuery,
  useSetUserPasswordMutation,
  useUpdateUserMutation,
} from '@/api/userApi';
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

const UserEditPage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [form] = Form.useForm();

  const { data: userData, isLoading: isLoadingUser } = useGetUserByIdQuery(id);
  const [updateUser, { isLoading: isUpdating }] = useUpdateUserMutation();
  const [setUserPassword, { isLoading: isSettingPassword }] = useSetUserPasswordMutation();

  useEffect(() => {
    if (!userData) {
      return;
    }

    form.setFieldsValue({
      name: `${userData.first_name || ''} ${userData.last_name || ''}`.trim(),
      email: userData.email,
      phone: userData.phone || '',
      role: userData.role,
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
