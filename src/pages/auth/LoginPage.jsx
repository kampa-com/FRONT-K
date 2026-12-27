import { useLocation, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { Form, message } from 'antd';
import { setCredentials } from '@store/slices/authSlice';
import { useLoginMutation } from '@/api/authApi';
import { useLazyGetCurrentUserQuery } from '@/api/userApi';
import { Button, Input, Card } from '@/components/ui';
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

      message.success('Успешный вход');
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
    <main className={styles.container}>
      <div className={styles.brand}>
        <span className={styles.brandName}>КАМПА</span>
        <p className={styles.brandText}>Касса, склад и расчёты с клиентами</p>
      </div>
      <Card className={styles.card}>
        <h1 className={styles.title}>Вход в систему</h1>
        <Form onFinish={onFinish} className={styles.form} layout="vertical">
          <Form.Item
            name="email"
            label="Почта"
            rules={[
              { required: true, message: 'Пожалуйста, введите вашу почту' },
              { type: 'email', message: 'Введите корректную почту' },
            ]}
          >
            <Input type="email" disabled={isSubmitting} />
          </Form.Item>

          <Form.Item
            name="password"
            label="Пароль"
            rules={[{ required: true, message: 'Пожалуйста, введите ваш пароль' }]}
          >
            <Input.Password disabled={isSubmitting} />
          </Form.Item>

          <Form.Item className={styles.submit}>
            <Button type="primary" htmlType="submit" block loading={isSubmitting}>
              {isSubmitting ? 'Вход...' : 'Войти'}
            </Button>
          </Form.Item>
        </Form>
      </Card>
    </main>
  );
};

export default LoginPage;
