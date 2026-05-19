import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Input, Card } from '@/components/ui';
import { Select, Switch, message } from 'antd';
import { Users, ArrowLeft } from 'lucide-react';
import { useCreateCustomerMutation } from '@/api/customerApi';
import { useCreateSupplierMutation } from '@/api/supplierApi';
import { useGetUsersQuery } from '@/api/userApi';
import { PRICE_TYPE_OPTIONS } from '@/utils/pricing';
import styles from './CounterpartyCreatePage.module.scss';

const toList = (data) => (Array.isArray(data) ? data : data?.results || []);

const getEmptyForm = (type) => ({
  type,
  name: '',
  legal_name: '',
  inn: '',
  contact_person: '',
  phone: '',
  email: '',
  address: '',
  agent: undefined,
  price_type: 'standard',
  note: '',
  is_active: true,
});

const buildPayload = (formData) => {
  const payload = {
    name: formData.name,
    legal_name: formData.legal_name || formData.name,
    inn: formData.inn || '',
    contact_person: formData.contact_person || '',
    phone: formData.phone || '',
    email: formData.email || '',
    address: formData.address || '',
    note: formData.note || '',
    is_active: formData.is_active,
  };

  if (formData.type === 'customer') {
    payload.agent = formData.agent;
    payload.price_type = formData.price_type || 'standard';
  }

  return payload;
};

const CounterpartyCreatePage = ({ partyType = 'customer' }) => {
  const navigate = useNavigate();
  const basePath = partyType === 'supplier' ? '/suppliers' : '/customers';
  const [formData, setFormData] = useState(getEmptyForm(partyType));
  const [createCustomer, { isLoading: isCreatingCustomer }] = useCreateCustomerMutation();
  const [createSupplier, { isLoading: isCreatingSupplier }] = useCreateSupplierMutation();
  const { data: usersData, isLoading: isLoadingUsers } = useGetUsersQuery(
    { role: 'agent', page_size: 100 },
    { skip: partyType === 'supplier' }
  );
  const agents = toList(usersData).filter((user) => user.role === 'agent');
  const isLoading = isCreatingCustomer || isCreatingSupplier;

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const showApiErrors = (error) => {
    if (error.data) {
      Object.entries(error.data).forEach(([field, errors]) => {
        message.error(`${field}: ${Array.isArray(errors) ? errors[0] : errors}`);
      });
    } else {
      message.error('Ошибка при создании');
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const payload = buildPayload(formData);

    if (formData.type === 'customer' && !formData.agent) {
      message.error('Для клиента нужно выбрать агента');
      return;
    }

    try {
      if (formData.type === 'supplier') {
        await createSupplier(payload).unwrap();
        message.success('Поставщик создан');
      } else {
        await createCustomer(payload).unwrap();
        message.success('Клиент создан');
      }

      navigate(basePath);
    } catch (error) {
      console.error('Create party error:', error);
      showApiErrors(error);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Button variant="ghost" onClick={() => navigate(basePath)}>
          <ArrowLeft size={20} />
          Назад
        </Button>
      </div>

      <Card
        title={
          <div className={styles.titleSection}>
            <Users className={styles.icon} />
            <h2 className={styles.title}>
              {partyType === 'supplier' ? 'Создание поставщика' : 'Создание клиента'}
            </h2>
          </div>
        }
      >
        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Основная информация</h3>
            <div className={styles.grid}>
              <Input
                name="name"
                placeholder="Название"
                value={formData.name}
                onChange={handleChange}
                disabled={isLoading}
                required
              />

              <Input
                name="legal_name"
                placeholder="Юридическое название"
                value={formData.legal_name}
                onChange={handleChange}
                disabled={isLoading}
              />

              <Input
                name="inn"
                placeholder="ИНН"
                value={formData.inn}
                onChange={handleChange}
                disabled={isLoading}
              />

              <Input
                name="contact_person"
                placeholder="Контактное лицо"
                value={formData.contact_person}
                onChange={handleChange}
                disabled={isLoading}
              />

              <Input
                name="phone"
                type="tel"
                placeholder="Телефон"
                value={formData.phone}
                onChange={handleChange}
                disabled={isLoading}
              />

              <Input
                name="email"
                type="email"
                placeholder="Email"
                value={formData.email}
                onChange={handleChange}
                disabled={isLoading}
              />

              <Input
                name="address"
                placeholder="Адрес"
                value={formData.address}
                onChange={handleChange}
                className={styles.fullWidth}
                disabled={isLoading}
              />

              {partyType === 'customer' && (
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Агент</label>
                  <Select
                    placeholder="Выберите агента"
                    value={formData.agent}
                    onChange={(value) => setFormData((prev) => ({ ...prev, agent: value }))}
                    loading={isLoadingUsers}
                    disabled={isLoading}
                    options={agents.map((agent) => ({
                      value: agent.id,
                      label:
                        agent.full_name ||
                        `${agent.first_name || ''} ${agent.last_name || ''}`.trim() ||
                        agent.email,
                    }))}
                  />
                </div>
              )}

              {partyType === 'customer' && (
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Тип цены</label>
                  <Select
                    value={formData.price_type}
                    onChange={(value) => setFormData((prev) => ({ ...prev, price_type: value }))}
                    disabled={isLoading}
                    options={PRICE_TYPE_OPTIONS}
                  />
                </div>
              )}

              <div className={styles.inputGroup}>
                <label className={styles.label}>Активен</label>
                <Switch
                  checked={formData.is_active}
                  onChange={(checked) => setFormData((prev) => ({ ...prev, is_active: checked }))}
                  disabled={isLoading}
                />
              </div>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Примечание</h3>
            <textarea
              name="note"
              placeholder="Дополнительная информация"
              value={formData.note}
              onChange={handleChange}
              className={styles.textarea}
              rows={4}
              disabled={isLoading}
            />
          </div>

          <div className={styles.actions}>
            <Button type="primary" htmlType="submit" loading={isLoading}>
              Создать
            </Button>
            <Button htmlType="button" variant="outline" onClick={() => navigate(basePath)} disabled={isLoading}>
              Отмена
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default CounterpartyCreatePage;
