import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Form, Input, message, Spin } from 'antd';
import { Building2, ArrowLeft } from 'lucide-react';
import { useGetCompanyByIdQuery, useUpdateCompanyMutation } from '@/api/companyApi';
import styles from './CompanyCreatePage.module.scss';

const CompanyEditPage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [form] = Form.useForm();

  const { data: companyData, isLoading: isLoadingCompany } = useGetCompanyByIdQuery(id);
  const [updateCompany, { isLoading: isUpdating }] = useUpdateCompanyMutation();

  useEffect(() => {
    if (companyData) {
      form.setFieldsValue({
        name: companyData.name,
        inn: companyData.inn,
        kpp: companyData.kpp || '',
        ogrn: companyData.ogrn || '',
        address: companyData.address || '',
        legal_address: companyData.legal_address || '',
        phone: companyData.phone || '',
        email: companyData.email || '',
        mbank_phone: companyData.mbank_phone || '',
        director: companyData.director || '',
        accountant: companyData.accountant || '',
      });
    }
  }, [companyData, form]);

  const handleSubmit = async (values) => {
    try {
      await updateCompany({ id, ...values }).unwrap();
      message.success('Компания успешно обновлена');
      navigate('/companies');
    } catch (error) {
      console.error('Update error:', error);
      if (error.data) {
        Object.entries(error.data).forEach(([field, messages]) => {
          message.error(`${field}: ${Array.isArray(messages) ? messages[0] : messages}`);
        });
      } else {
        message.error('Ошибка при обновлении компании');
      }
    }
  };

  if (isLoadingCompany) {
    return (
      <div className={styles.container}>
        <div style={{ textAlign: 'center', padding: 'var(--space-state)' }}>
          <Spin size="large" />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Button variant="ghost" onClick={() => navigate('/companies')}>
          <ArrowLeft size={20} />
          Назад
        </Button>
      </div>

      <Card
        title={
          <div className={styles.titleSection}>
            <Building2 className={styles.icon} />
            <h2 className={styles.title}>Редактирование компании</h2>
          </div>
        }
      >
        <Form form={form} onFinish={handleSubmit} layout="vertical" className={styles.form}>
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Основная информация</h3>
            <div className={styles.grid}>
              <Form.Item
                name="name"
                rules={[{ required: true, message: 'Пожалуйста, введите название компании' }]}
              >
                <Input placeholder="Название компании" />
              </Form.Item>
              <Form.Item name="inn" rules={[{ required: true, message: 'Пожалуйста, введите ИНН' }]}>
                <Input placeholder="ИНН" />
              </Form.Item>
              <Form.Item name="kpp">
                <Input placeholder="КПП" />
              </Form.Item>
              <Form.Item name="ogrn">
                <Input placeholder="ОГРН" />
              </Form.Item>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Адреса</h3>
            <div className={styles.grid}>
              <Form.Item name="address" className={styles.fullWidth}>
                <Input placeholder="Фактический адрес" />
              </Form.Item>
              <Form.Item name="legal_address" className={styles.fullWidth}>
                <Input placeholder="Юридический адрес" />
              </Form.Item>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Контакты</h3>
            <div className={styles.grid}>
              <Form.Item name="phone">
                <Input placeholder="Телефон" />
              </Form.Item>
              <Form.Item name="email" rules={[{ type: 'email', message: 'Введите корректный email' }]}>
                <Input placeholder="Email" />
              </Form.Item>
              <Form.Item name="mbank_phone" label="Номер телефона для MBank QR">
                <Input placeholder="+996700123456" />
              </Form.Item>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Ответственные лица</h3>
            <div className={styles.grid}>
              <Form.Item name="director">
                <Input placeholder="Директор" />
              </Form.Item>
              <Form.Item name="accountant">
                <Input placeholder="Главный бухгалтер" />
              </Form.Item>
            </div>
          </div>

          <div className={styles.actions}>
            <Button type="primary" htmlType="submit" loading={isUpdating}>
              Сохранить изменения
            </Button>
            <Button htmlType="button" onClick={() => navigate('/companies')} disabled={isUpdating}>
              Отмена
            </Button>
          </div>
        </Form>
      </Card>
    </div>
  );
};

export default CompanyEditPage;
