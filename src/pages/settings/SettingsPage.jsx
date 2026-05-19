import { Card, Form, Switch, Select, Button, message } from 'antd';
import styles from './SettingsPage.module.scss';

const { Option } = Select;

const SettingsPage = () => {
  const onFinish = (values) => {
    console.log('Received values of form: ', values);
    message.success('Настройки успешно сохранены!');
  };

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Настройки</h1>
      <Card title="Основные настройки">
        <Form
          layout="vertical"
          onFinish={onFinish}
          initialValues={{
            theme: 'light',
            language: 'ru',
            notifications: true,
          }}
        >
          <Form.Item name="theme" label="Тема оформления">
            <Select style={{ width: 200 }}>
              <Option value="light">Светлая</Option>
              <Option value="dark">Темная</Option>
            </Select>
          </Form.Item>
          <Form.Item name="language" label="Язык интерфейса">
            <Select style={{ width: 200 }}>
              <Option value="ru">Русский</Option>
              <Option value="en">English</Option>
            </Select>
          </Form.Item>
          <Form.Item name="notifications" label="Получать уведомления" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit">
              Сохранить настройки
            </Button>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
};

export default SettingsPage;
