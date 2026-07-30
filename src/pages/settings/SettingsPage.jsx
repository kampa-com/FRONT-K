import { useEffect } from 'react';
import { Card, Form, Switch, Select, Button, Input, Spin, message } from 'antd';
import { useGetCompaniesQuery, usePartialUpdateCompanyMutation } from '@/api/companyApi';
import { getRows } from '@/utils/apiList';
import styles from './SettingsPage.module.scss';

const { Option } = Select;

const SettingsPage = () => {
  const [companyForm] = Form.useForm();
  
  const { data: companiesData, isLoading: isLoadingCompanies } = useGetCompaniesQuery();
  const [partialUpdateCompany, { isLoading: isUpdatingCompany }] = usePartialUpdateCompanyMutation();

  const companies = getRows(companiesData);
  const company = companies[0];

  useEffect(() => {
    if (company) {
      companyForm.setFieldsValue({
        name: company.name,
        inn: company.inn,
        phone: company.phone || '',
        mbank_phone: company.mbank_phone || '',
      });
    }
  }, [company, companyForm]);

  const onFinish = (values) => {
    console.log('Received values of form: ', values);
    message.success('Настройки приложения успешно сохранены!');
  };

  const onCompanyFinish = async (values) => {
    if (!company) return;
    try {
      await partialUpdateCompany({ id: company.id, ...values }).unwrap();
      message.success('Настройки компании успешно сохранены!');
    } catch (err) {
      console.error('Update company error:', err);
      message.error('Не удалось сохранить настройки компании');
    }
  };

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Настройки</h1>
      
      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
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

        {isLoadingCompanies ? (
          <Card title="Настройки компании">
            <div style={{ display: 'flex', justifyContent: 'center', padding: '24px' }}>
              <Spin>
              <div style={{ padding: 24 }}>Загрузка данных компании...</div>
            </Spin>
            </div>
          </Card>
        ) : (
          company && (
            <Card title="Настройки компании">
              <Form
                form={companyForm}
                layout="vertical"
                onFinish={onCompanyFinish}
              >
                <Form.Item name="name" label="Название организации" rules={[{ required: true, message: 'Введите название организации' }]}>
                  <Input placeholder="ООО Моя Компания" />
                </Form.Item>
                
                <Form.Item name="inn" label="ИНН" rules={[{ required: true, message: 'Введите ИНН' }]}>
                  <Input placeholder="ИНН организации" />
                </Form.Item>
                
                <Form.Item name="phone" label="Контактный телефон">
                  <Input placeholder="Телефон организации" />
                </Form.Item>
                
                <Form.Item name="mbank_phone" label="Номер телефона для MBank QR" tooltip="Используется для генерации платежного QR-кода на кассе">
                  <Input placeholder="+996XXXXXXXXX" />
                </Form.Item>

                <Form.Item>
                  <Button type="primary" htmlType="submit" loading={isUpdatingCompany}>
                    Сохранить настройки компании
                  </Button>
                </Form.Item>
              </Form>
            </Card>
          )
        )}
      </div>
    </div>
  );
};

export default SettingsPage;
