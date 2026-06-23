import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Input, Card } from '@/components/ui';
import { Select, Spin, Switch, message } from 'antd';
import { Users, ArrowLeft } from 'lucide-react';
import { useGetCustomerByIdQuery, useUpdateCustomerMutation } from '@/api/customerApi';
import { useGetSupplierByIdQuery, useUpdateSupplierMutation } from '@/api/supplierApi';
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
  const party = isSupplier ? supplier : customer;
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
      message.error('\u041e\u0448\u0438\u0431\u043a\u0430 \u043f\u0440\u0438 \u0441\u043e\u0445\u0440\u0430\u043d\u0435\u043d\u0438\u0438');
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const payload = { id, ...buildPayload(formData, isSupplier) };

    try {
      if (isSupplier) {
        await updateSupplier(payload).unwrap();
        message.success('\u041f\u043e\u0441\u0442\u0430\u0432\u0449\u0438\u043a \u043e\u0431\u043d\u043e\u0432\u043b\u0435\u043d');
      } else {
        await updateCustomer(payload).unwrap();
        message.success('\u041a\u043b\u0438\u0435\u043d\u0442 \u043e\u0431\u043d\u043e\u0432\u043b\u0435\u043d');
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
          \u041d\u0430\u0437\u0430\u0434
        </Button>
      </div>

      <Card
        title={
          <div className={styles.titleSection}>
            <Users className={styles.icon} />
            <h2 className={styles.title}>
              {isSupplier
                ? '\u0420\u0435\u0434\u0430\u043a\u0442\u0438\u0440\u043e\u0432\u0430\u043d\u0438\u0435 \u043f\u043e\u0441\u0442\u0430\u0432\u0449\u0438\u043a\u0430'
                : '\u0420\u0435\u0434\u0430\u043a\u0442\u0438\u0440\u043e\u0432\u0430\u043d\u0438\u0435 \u043a\u043b\u0438\u0435\u043d\u0442\u0430'}
            </h2>
          </div>
        }
      >
        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>\u041e\u0441\u043d\u043e\u0432\u043d\u0430\u044f \u0438\u043d\u0444\u043e\u0440\u043c\u0430\u0446\u0438\u044f</h3>
            <div className={styles.grid}>
              <Input
                name="name"
                placeholder="\u041d\u0430\u0437\u0432\u0430\u043d\u0438\u0435"
                value={formData.name}
                onChange={handleChange}
                disabled={isLoading}
                required
              />

              <Input
                name="legal_name"
                placeholder="\u042e\u0440\u0438\u0434\u0438\u0447\u0435\u0441\u043a\u043e\u0435 \u043d\u0430\u0437\u0432\u0430\u043d\u0438\u0435"
                value={formData.legal_name}
                onChange={handleChange}
                disabled={isLoading}
              />

              <Input
                name="inn"
                placeholder="\u0418\u041d\u041d"
                value={formData.inn}
                onChange={handleChange}
                disabled={isLoading}
              />

              <Input
                name="contact_person"
                placeholder="\u041a\u043e\u043d\u0442\u0430\u043a\u0442\u043d\u043e\u0435 \u043b\u0438\u0446\u043e"
                value={formData.contact_person}
                onChange={handleChange}
                disabled={isLoading}
              />

              <Input
                name="phone"
                type="tel"
                placeholder="\u0422\u0435\u043b\u0435\u0444\u043e\u043d"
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
                placeholder="\u0410\u0434\u0440\u0435\u0441"
                value={formData.address}
                onChange={handleChange}
                className={styles.fullWidth}
                disabled={isLoading}
              />

              {!isSupplier && (
                <div className={styles.inputGroup}>
                  <label className={styles.label}>\u0422\u0438\u043f \u0446\u0435\u043d\u044b</label>
                  <Select
                    value={formData.price_type}
                    onChange={(value) => setFormData((prev) => ({ ...prev, price_type: value }))}
                    disabled={isLoading}
                    options={PRICE_TYPE_OPTIONS}
                  />
                </div>
              )}

              <div className={styles.inputGroup}>
                <label className={styles.label}>\u0410\u043a\u0442\u0438\u0432\u0435\u043d</label>
                <Switch
                  checked={formData.is_active}
                  onChange={(checked) => setFormData((prev) => ({ ...prev, is_active: checked }))}
                  disabled={isLoading}
                />
              </div>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>\u041f\u0440\u0438\u043c\u0435\u0447\u0430\u043d\u0438\u0435</h3>
            <textarea
              name="note"
              placeholder="\u0414\u043e\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u044c\u043d\u0430\u044f \u0438\u043d\u0444\u043e\u0440\u043c\u0430\u0446\u0438\u044f"
              value={formData.note}
              onChange={handleChange}
              className={styles.textarea}
              rows={4}
              disabled={isLoading}
            />
          </div>

          <div className={styles.actions}>
            <Button type="primary" htmlType="submit" loading={isLoading}>
              \u0421\u043e\u0445\u0440\u0430\u043d\u0438\u0442\u044c \u0438\u0437\u043c\u0435\u043d\u0435\u043d\u0438\u044f
            </Button>
            <Button htmlType="button" variant="outline" onClick={() => navigate(basePath)} disabled={isLoading}>
              \u041e\u0442\u043c\u0435\u043d\u0430
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default CounterpartyEditPage;
