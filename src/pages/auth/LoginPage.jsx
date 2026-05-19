import { useLocation, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { setCredentials } from '@store/slices/authSlice';
import { useLoginMutation } from '@/api/authApi';
import { useLazyGetCurrentUserQuery } from '@/api/userApi';
import { Button, Input, Card } from '@/components/ui';
import { Form, message } from 'antd';
import styles from './LoginPage.module.scss';

const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const [login, { isLoading }] = useLoginMutation();
  const [getCurrentUser, { isFetching: isUserLoading }] = useLazyGetCurrentUserQuery();
  const queryFrom = new URLSearchParams(location.search).get('from');
  const fromLocation = location.state?.from;
  const from =
    queryFrom ||
    (fromLocation
      ? `${fromLocation.pathname}${fromLocation.search || ''}${fromLocation.hash || ''}`
      : '/');
  const isSubmitting = isLoading || isUserLoading;

  const onFinish = async (values) => {
    try {
      const result = await login(values).unwrap();

      if (!result.access || !result.refresh) {
        message.error('Сервер не вернул токены авторизации');
        return;
      }

      dispatch(
        setCredentials({
          user: null,
          accessToken: result.access,
          refreshToken: result.refresh,
        })
      );

      try {
        const userData = await getCurrentUser().unwrap();

        dispatch(
          setCredentials({
            user: userData,
            accessToken: result.access,
            refreshToken: result.refresh,
          })
        );
      } catch (userError) {
        console.warn('Current user loading failed:', userError);
      }

      message.success('Успешный вход!');
      navigate(from, { replace: true });
    } catch (error) {
      console.error('Login error:', error);

      if (error.status === 401) {
        message.error('Неверный email или пароль');
      } else if (error.data?.detail) {
        message.error(error.data.detail);
      } else if (error.data?.email) {
        message.error(error.data.email[0]);
      } else if (error.data?.password) {
        message.error(error.data.password[0]);
      } else {
        message.error('Ошибка входа. Попробуйте позже.');
      }
    }
  };

  return (
    <div className={styles.container}>
      <Card className={styles.card} title={<h2 className={styles.title}>Вход в систему</h2>}>
        <Form onFinish={onFinish} className={styles.form} layout="vertical">
          <Form.Item
            name="email"
            label="Email"
            rules={[
              { required: true, message: 'Пожалуйста, введите ваш email!' },
              { type: 'email', message: 'Введите корректный email!' },
            ]}
          >
            <Input type="email" placeholder="Email" disabled={isSubmitting} />
          </Form.Item>

          <Form.Item
            name="password"
            label="Пароль"
            rules={[{ required: true, message: 'Пожалуйста, введите ваш пароль!' }]}
          >
            <Input type="password" placeholder="Пароль" disabled={isSubmitting} />
          </Form.Item>

          <Form.Item>
            <Button type="primary" htmlType="submit" block loading={isSubmitting}>
              {isSubmitting ? 'Вход...' : 'Войти'}
            </Button>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
};

export default LoginPage;
