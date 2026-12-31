import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Card, Form, Switch, Select, Button, Input, Spin, Upload, message } from 'antd';
import { Trash2, Upload as UploadIcon } from 'lucide-react';
import {
  useDeleteCompanyMbankQrMutation,
  useGetCompaniesQuery,
  usePartialUpdateCompanyMutation,
  useUploadCompanyMbankQrMutation,
} from '@/api/companyApi';
import { setLanguage, setNotificationsEnabled, setTheme } from '@store/slices/uiSlice';
import { selectCurrentUser } from '@store/slices/authSlice';
import { getApiErrorMessages } from '@/utils/apiError';
import { getRows } from '@/utils/apiList';
import styles from './SettingsPage.module.scss';

const { Option } = Select;

// Больше 5 МБ — это не QR, а фото с камеры: бэкенд отдаст 413/400,
// а кассе такую картинку всё равно грузить незачем.
const MAX_QR_SIZE = 5 * 1024 * 1024;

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
  const [uploadMbankQr, { isLoading: isUploadingQr }] = useUploadCompanyMbankQrMutation();
  const [deleteMbankQr, { isLoading: isDeletingQr }] = useDeleteCompanyMbankQrMutation();

  const companies = getRows(companiesData);
  // Владельцу сервиса приходят все компании — берём ту, в которой он работает.
  const company = companies.find(({ id }) => id === currentUser?.company) || companies[0];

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

  // Загрузку делаем сразу при выборе файла (Upload.LIST_IGNORE — свой превью
  // вместо списка antd), чтобы кассе не приходилось ждать «Сохранить».
  const handleQrUpload = async (file) => {
    if (!company) return Upload.LIST_IGNORE;

    if (!file.type?.startsWith('image/')) {
      message.error('Загрузите изображение QR-кода (PNG или JPG)');
      return Upload.LIST_IGNORE;
    }

    if (file.size > MAX_QR_SIZE) {
      message.error('Файл больше 5 МБ — сожмите или сделайте скриншот QR');
      return Upload.LIST_IGNORE;
    }

    try {
      await uploadMbankQr({ id: company.id, file }).unwrap();
      message.success('QR-код загружен — касса покажет это фото');
    } catch (err) {
      console.error('Upload mbank qr error:', err);
      getApiErrorMessages(err, 'Не удалось загрузить QR-код').forEach((text) => message.error(text));
    }

    return Upload.LIST_IGNORE;
  };

  const handleQrDelete = async () => {
    if (!company) return;

    try {
      await deleteMbankQr(company.id).unwrap();
      message.success('Фото QR-кода удалено');
    } catch (err) {
      console.error('Delete mbank qr error:', err);
      message.error('Не удалось удалить фото QR-кода');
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
                
                <Form.Item
                  name="mbank_phone"
                  label="Номер телефона для MBank QR"
                  tooltip="Запасной вариант: QR сгенерируется по номеру, если фото не загружено"
                >
                  <Input placeholder="+996XXXXXXXXX" />
                </Form.Item>

                <Form.Item>
                  <Button type="primary" htmlType="submit" loading={isUpdatingCompany}>
                    Сохранить настройки компании
                  </Button>
                </Form.Item>
              </Form>

              <div className={styles.qrBlock}>
                <h3 className={styles.qrTitle}>Фото QR-кода для оплаты</h3>
                <p className={styles.qrHint}>
                  Загрузите готовый QR из приложения банка — именно он показывается кассиру.
                  Пока фото нет, QR генерируется по номеру MBank выше.
                </p>

                <div className={styles.qrRow}>
                  {company.mbank_qr_image && (
                    <img
                      className={styles.qrPreview}
                      src={company.mbank_qr_image}
                      alt="Загруженный QR-код для оплаты"
                    />
                  )}

                  <div className={styles.qrActions}>
                    <Upload accept="image/*" maxCount={1} showUploadList={false} beforeUpload={handleQrUpload}>
                      <Button icon={<UploadIcon size={16} />} loading={isUploadingQr}>
                        {company.mbank_qr_image ? 'Заменить фото' : 'Загрузить фото'}
                      </Button>
                    </Upload>

                    {company.mbank_qr_image && (
                      <Button danger icon={<Trash2 size={16} />} loading={isDeletingQr} onClick={handleQrDelete}>
                        Удалить
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          )
        )}
      </div>
    </div>
  );
};

export default SettingsPage;
