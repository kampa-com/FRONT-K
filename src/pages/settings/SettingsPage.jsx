import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Card, Form, Switch, Select, Button, Input, Spin, message } from 'antd';
import { useGetCompaniesQuery, usePartialUpdateCompanyMutation } from '@/api/companyApi';
import { setLanguage, setNotificationsEnabled, setTheme } from '@store/slices/uiSlice';
import { selectCurrentUser } from '@store/slices/authSlice';
import { getRows } from '@/utils/apiList';
import styles from './SettingsPage.module.scss';

const { Option } = Select;

const SettingsPage = () => {
  const [companyForm] = Form.useForm();
  const dispatch = useDispatch();
  const appSettings = useSelector((state) => state.ui);
  const currentUser = useSelector(selectCurrentUser);
  // Реквизиты компании (ИНН, название, телефон MBank) — не для всех: маршрут
  // закрыт ролями, но страницу могут отрендерить и напрямую, поэтому блок
  // прячем ещё и здесь.
  const canEditCompany = ['super_admin', 'company_admin'].includes(currentUser?.role);
  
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

  // Раньше кнопка только писала значения в консоль и показывала «успешно
  // сохранены» — при перезагрузке всё сбрасывалось.
  const onFinish = (values) => {
    dispatch(setTheme(values.theme));
    dispatch(setLanguage(values.language));
    dispatch(setNotificationsEnabled(values.notifications));
    message.success('Настройки приложения сохранены');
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
              theme: appSettings.theme,
              language: appSettings.language,
              notifications: appSettings.notificationsEnabled,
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

        {!canEditCompany ? null : isLoadingCompanies ? (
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
