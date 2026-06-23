import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Button, Input, Card } from '@/components/ui';
import { Select, Switch, message } from 'antd';
import { Users, ArrowLeft } from 'lucide-react';
import { useCreateCustomerMutation } from '@/api/customerApi';
import { useCreateSupplierMutation } from '@/api/supplierApi';
import { selectCurrentUser } from '@/store/slices/authSlice';
import { PRICE_TYPE_OPTIONS } from '@/utils/pricing';
import styles from './CounterpartyCreatePage.module.scss';

const getEmptyForm = (type) => ({
  type,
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
    payload.price_type = formData.price_type || 'standard';
  }

  return payload;
};

const CounterpartyCreatePage = ({ partyType = 'customer' }) => {
  const navigate = useNavigate();
  const currentUser = useSelector(selectCurrentUser);
  const basePath = partyType === 'supplier' ? '/suppliers' : '/customers';
  const [formData, setFormData] = useState(getEmptyForm(partyType));
  const [createCustomer, { isLoading: isCreatingCustomer }] = useCreateCustomerMutation();
  const [createSupplier, { isLoading: isCreatingSupplier }] = useCreateSupplierMutation();
  const isLoading = isCreatingCustomer || isCreatingSupplier;
  const isAgentCustomerFlow = partyType === 'customer' && currentUser?.role === 'agent';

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
      message.error('\u041e\u0448\u0438\u0431\u043a\u0430 \u043f\u0440\u0438 \u0441\u043e\u0437\u0434\u0430\u043d\u0438\u0438');
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const payload = buildPayload(formData);

    try {
      if (formData.type === 'supplier') {
        await createSupplier(payload).unwrap();
        message.success('\u041f\u043e\u0441\u0442\u0430\u0432\u0449\u0438\u043a \u0441\u043e\u0437\u0434\u0430\u043d');
      } else {
        await createCustomer(payload).unwrap();
        message.success('\u041a\u043b\u0438\u0435\u043d\u0442 \u0441\u043e\u0437\u0434\u0430\u043d');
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
          \u041d\u0430\u0437\u0430\u0434
        </Button>
      </div>

      <Card
        title={
          <div className={styles.titleSection}>
            <Users className={styles.icon} />
            <h2 className={styles.title}>
              {partyType === 'supplier'
                ? '\u0421\u043e\u0437\u0434\u0430\u043d\u0438\u0435 \u043f\u043e\u0441\u0442\u0430\u0432\u0449\u0438\u043a\u0430'
                : '\u0421\u043e\u0437\u0434\u0430\u043d\u0438\u0435 \u043a\u043b\u0438\u0435\u043d\u0442\u0430'}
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

              {partyType === 'customer' && (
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

          {isAgentCustomerFlow && (
            <div className={styles.section}>
              <p className={styles.sectionTitle}>
                \u041a\u043b\u0438\u0435\u043d\u0442 \u0431\u0443\u0434\u0435\u0442 \u0430\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0447\u0435\u0441\u043a\u0438 \u043f\u0440\u0438\u0432\u044f\u0437\u0430\u043d \u043a \u0432\u0430\u043c \u043a\u0430\u043a \u043a \u0430\u0433\u0435\u043d\u0442\u0443.
              </p>
            </div>
          )}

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
              \u0421\u043e\u0437\u0434\u0430\u0442\u044c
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

export default CounterpartyCreatePage;
