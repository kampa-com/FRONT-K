import { useNavigate } from 'react-router-dom';
import { Button, Card, Form, Input, message } from 'antd';
import { Building2, ArrowLeft } from 'lucide-react';
import { useCreateCompanyMutation } from '@/api/companyApi';
import styles from './CompanyCreatePage.module.scss';

const CompanyCreatePage = () => {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [createCompany, { isLoading }] = useCreateCompanyMutation();

  const handleSubmit = async (values) => {
    try {
      await createCompany(values).unwrap();
      message.success('Компания успешно создана');
      navigate('/companies');
    } catch (error) {
      console.error('Create error:', error);
      if (error.data) {
        Object.entries(error.data).forEach(([field, messages]) => {
          message.error(`${field}: ${Array.isArray(messages) ? messages[0] : messages}`);
        });
      } else {
        message.error('Ошибка при создании компании');
      }
    }
  };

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
            <h2 className={styles.title}>Создание компании</h2>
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
            <Button type="primary" htmlType="submit" loading={isLoading}>
              Создать компанию
            </Button>
            <Button htmlType="button" onClick={() => navigate('/companies')} disabled={isLoading}>
              Отмена
            </Button>
          </div>
        </Form>
      </Card>
    </div>
  );
};

export default CompanyCreatePage;
