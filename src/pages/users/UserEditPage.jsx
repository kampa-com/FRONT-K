import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Form, Input, Select, message, Spin } from 'antd';
import { ArrowLeft } from 'lucide-react';
import {
  useGetUserByIdQuery,
  useSetUserPasswordMutation,
  useUpdateUserMutation,
} from '@/api/userApi';
import styles from '@pages/users/UserForm.module.scss';

const roleOptions = [
  { value: 'manager', label: 'РњРµРЅРµРґР¶РµСЂ' },
  { value: 'company_admin', label: 'РђРґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂ РєРѕРјРїР°РЅРёРё' },
  { value: 'accountant', label: 'Р‘СѓС…РіР°Р»С‚РµСЂ' },
  { value: 'employee', label: 'РЎРѕС‚СЂСѓРґРЅРёРє' },
  { value: 'driver', label: 'Р’РѕРґРёС‚РµР»СЊ' },
  { value: 'warehouse_worker', label: 'РљР»Р°РґРѕРІС‰РёРє' },
  { value: 'agent', label: 'РђРіРµРЅС‚' },
];

const UserEditPage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [form] = Form.useForm();

  const { data: userData, isLoading: isLoadingUser } = useGetUserByIdQuery(id);
  const [updateUser, { isLoading: isUpdating }] = useUpdateUserMutation();
  const [setUserPassword, { isLoading: isSettingPassword }] = useSetUserPasswordMutation();

  useEffect(() => {
    if (!userData) {
      return;
    }

    form.setFieldsValue({
      name: `${userData.first_name || ''} ${userData.last_name || ''}`.trim(),
      email: userData.email,
      phone: userData.phone || '',
      role: userData.role,
    });
  }, [userData, form]);

  const handleSubmit = async (values) => {
    try {
      const nameParts = values.name?.trim().split(' ') || [];
      const userUpdateData = {
        email: values.email,
        first_name: nameParts[0] || '',
        last_name: nameParts.slice(1).join(' ') || '',
        phone: values.phone,
        role: values.role,
      };

      await updateUser({ id, ...userUpdateData }).unwrap();

      if (values.password) {
        await setUserPassword({
          id,
          new_password: values.password,
          new_password_confirm: values.password_confirm,
        }).unwrap();
      }

      message.success('РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ СѓСЃРїРµС€РЅРѕ РѕР±РЅРѕРІР»РµРЅ');
      navigate('/users');
    } catch (error) {
      console.error('Update user error:', error);
      if (error?.data) {
        Object.entries(error.data).forEach(([field, messages]) => {
          message.error(`${field}: ${Array.isArray(messages) ? messages[0] : messages}`);
        });
      } else {
        message.error('РћС€РёР±РєР° РїСЂРё РѕР±РЅРѕРІР»РµРЅРёРё РїРѕР»СЊР·РѕРІР°С‚РµР»СЏ');
      }
    }
  };

  if (isLoadingUser) {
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
        <Button type="text" icon={<ArrowLeft />} onClick={() => navigate(-1)} />
        <h1 className={styles.title}>Р РµРґР°РєС‚РёСЂРѕРІР°С‚СЊ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏ</h1>
      </div>

      <Card title={<h2 className={styles.formTitle}>РћСЃРЅРѕРІРЅР°СЏ РёРЅС„РѕСЂРјР°С†РёСЏ</h2>}>
        <Form form={form} onFinish={handleSubmit} layout="vertical" className={styles.form}>
          <div className={styles.formGrid}>
            <Form.Item
              name="name"
              label="РРјСЏ"
              rules={[{ required: true, message: 'РџРѕР¶Р°Р»СѓР№СЃС‚Р°, РІРІРµРґРёС‚Рµ РёРјСЏ' }]}
            >
              <Input placeholder="РРІР°РЅ РРІР°РЅРѕРІ" />
            </Form.Item>

            <Form.Item
              name="email"
              label="Email"
              rules={[
                { required: true, message: 'РџРѕР¶Р°Р»СѓР№СЃС‚Р°, РІРІРµРґРёС‚Рµ email' },
                { type: 'email', message: 'Р’РІРµРґРёС‚Рµ РєРѕСЂСЂРµРєС‚РЅС‹Р№ email' },
              ]}
            >
              <Input placeholder="user@example.com" />
            </Form.Item>

            <Form.Item name="phone" label="РўРµР»РµС„РѕРЅ">
              <Input placeholder="+996 555 123 456" />
            </Form.Item>

            <Form.Item
              name="role"
              label="Р РѕР»СЊ"
              rules={[{ required: true, message: 'РџРѕР¶Р°Р»СѓР№СЃС‚Р°, РІС‹Р±РµСЂРёС‚Рµ СЂРѕР»СЊ' }]}
            >
              <Select options={roleOptions} />
            </Form.Item>

            <Form.Item
              name="password"
              label="РќРѕРІС‹Р№ РїР°СЂРѕР»СЊ (РѕСЃС‚Р°РІСЊС‚Рµ РїСѓСЃС‚С‹Рј, РµСЃР»Рё РЅРµ С…РѕС‚РёС‚Рµ РјРµРЅСЏС‚СЊ)"
              rules={[{ min: 8, message: 'РџР°СЂРѕР»СЊ РґРѕР»Р¶РµРЅ СЃРѕРґРµСЂР¶Р°С‚СЊ РјРёРЅРёРјСѓРј 8 СЃРёРјРІРѕР»РѕРІ' }]}
            >
              <Input.Password placeholder="********" />
            </Form.Item>

            <Form.Item
              name="password_confirm"
              label="РџРѕРґС‚РІРµСЂРґРёС‚Рµ РЅРѕРІС‹Р№ РїР°СЂРѕР»СЊ"
              dependencies={['password']}
              rules={[
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (!value && !getFieldValue('password')) {
                      return Promise.resolve();
                    }
                    if (!value || getFieldValue('password') === value) {
                      return Promise.resolve();
                    }
                    return Promise.reject(new Error('РџР°СЂРѕР»Рё РЅРµ СЃРѕРІРїР°РґР°СЋС‚'));
                  },
                }),
              ]}
            >
              <Input.Password placeholder="********" />
            </Form.Item>
          </div>

          <div className={styles.formActions}>
            <Button type="primary" htmlType="submit" loading={isUpdating || isSettingPassword}>
              РЎРѕС…СЂР°РЅРёС‚СЊ
            </Button>
            <Button onClick={() => navigate('/users')} disabled={isUpdating || isSettingPassword}>
              РћС‚РјРµРЅР°
            </Button>
          </div>
        </Form>
      </Card>
    </div>
  );
};

export default UserEditPage;
