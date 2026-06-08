import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Input, Card } from '@/components/ui';
import { Select, Spin, Switch, message } from 'antd';
import { Users, ArrowLeft } from 'lucide-react';
import {
  useGetCustomerByIdQuery,
  useUpdateCustomerMutation,
} from '@/api/customerApi';
import {
  useGetSupplierByIdQuery,
  useUpdateSupplierMutation,
} from '@/api/supplierApi';
import { useGetUsersQuery } from '@/api/userApi';
import { getRows } from '@/utils/apiList';
import { PRICE_TYPE_OPTIONS } from '@/utils/pricing';
import styles from './CounterpartyCreatePage.module.scss';

const emptyForm = {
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
};

const getPartyInn = (party) => party?.inn || party?.tin || party?.iin || party?.tax_id || '';
const getPartyPhone = (party) =>
  party?.phone || party?.phone_number || party?.phoneNumber || party?.contact_phone || '';

const buildPayload = (formData, isSupplier) => {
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

  if (!isSupplier) {
    payload.agent = formData.agent;
    payload.price_type = formData.price_type || 'standard';
  }

  return payload;
};

const CounterpartyEditPage = ({ partyType }) => {
  const navigate = useNavigate();
  const params = useParams();
  const type = partyType || params.type || 'customer';
  const { id } = params;
  const isSupplier = type === 'supplier';
  const basePath = isSupplier ? '/suppliers' : '/customers';
  const [formData, setFormData] = useState(emptyForm);

  const { data: customer, isLoading: isLoadingCustomer } = useGetCustomerByIdQuery(id, {
    skip: isSupplier,
  });
  const { data: supplier, isLoading: isLoadingSupplier } = useGetSupplierByIdQuery(id, {
    skip: !isSupplier,
  });
  const [updateCustomer, { isLoading: isUpdatingCustomer }] = useUpdateCustomerMutation();
  const [updateSupplier, { isLoading: isUpdatingSupplier }] = useUpdateSupplierMutation();
  const { data: usersData, isLoading: isLoadingUsers } = useGetUsersQuery(
    { role: 'agent', page_size: 200 },
    { skip: isSupplier }
  );

  const party = isSupplier ? supplier : customer;
  const agents = getRows(usersData).filter((user) => user.role === 'agent');
  const isLoading = isLoadingCustomer || isLoadingSupplier || isUpdatingCustomer || isUpdatingSupplier;

  useEffect(() => {
    if (party) {
      setFormData({
        name: party.name || '',
        legal_name: party.legal_name || '',
        inn: getPartyInn(party),
        contact_person: party.contact_person || '',
        phone: getPartyPhone(party),
        email: party.email || '',
        address: party.address || '',
        agent: party.agent || undefined,
        price_type: party.price_type || 'standard',
        note: party.note || '',
        is_active: party.is_active ?? true,
      });
    }
  }, [party]);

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
      message.error('Ошибка при сохранении');
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const payload = { id, ...buildPayload(formData, isSupplier) };

    if (!isSupplier && !formData.agent) {
      message.error('Для клиента нужно выбрать агента');
      return;
    }

    try {
      if (isSupplier) {
        await updateSupplier(payload).unwrap();
        message.success('Поставщик обновлен');
      } else {
        await updateCustomer(payload).unwrap();
        message.success('Клиент обновлен');
      }

      navigate(basePath);
    } catch (error) {
      console.error('Update party error:', error);
      showApiErrors(error);
    }
  };

  if ((isSupplier && isLoadingSupplier) || (!isSupplier && isLoadingCustomer)) {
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
              {isSupplier ? 'Редактирование поставщика' : 'Редактирование клиента'}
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

              {!isSupplier && (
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

              {!isSupplier && (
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
              Сохранить изменения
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

export default CounterpartyEditPage;
