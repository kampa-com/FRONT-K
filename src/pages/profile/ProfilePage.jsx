import { useSelector } from 'react-redux';
import { Card, Tag } from 'antd';
import { DollarSign, Mail, Shield, User } from 'lucide-react';
import { selectCurrentUser } from '@store/slices/authSlice';
import { PRICE_TYPE_LABELS } from '@/utils/pricing';
import styles from './ProfilePage.module.scss';

const ROLE_LABELS = {
  super_admin: 'Супер-администратор',
  company_admin: 'Администратор компании',
  manager: 'Менеджер',
  accountant: 'Бухгалтер',
  employee: 'Сотрудник',
  driver: 'Водитель',
  warehouse_worker: 'Кладовщик',
  warehouse_keeper: 'Кладовщик',
  agent: 'Агент',
  cashier: 'Кассир',
};

const ProfilePage = () => {
  const currentUser = useSelector(selectCurrentUser);

  const fullName =
    currentUser?.full_name ||
    `${currentUser?.first_name || ''} ${currentUser?.last_name || ''}`.trim() ||
    currentUser?.name ||
    'Не указано';

  const facts = [
    { label: 'ФИО', value: fullName, icon: User },
    { label: 'Email', value: currentUser?.email || 'Не указан', icon: Mail },
    {
      label: 'Роль',
      value: ROLE_LABELS[currentUser?.role] || currentUser?.role || 'Не указана',
      icon: Shield,
    },
    { label: 'Телефон', value: currentUser?.phone || 'Не указан', icon: User },
  ];

  if (currentUser?.role === 'agent') {
    facts.push({
      label: 'Тип цены агента',
      value:
        currentUser?.agent_price_type_display ||
        PRICE_TYPE_LABELS[currentUser?.agent_price_type || 'standard'] ||
        'Не указан',
      icon: DollarSign,
    });
  }

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Профиль</h1>

      <Card className={styles.profileCard}>
        <div className={styles.hero}>
          <div>
            <div className={styles.name}>{fullName}</div>
            <div className={styles.email}>{currentUser?.email || 'Без email'}</div>
          </div>
          {currentUser?.role ? <Tag color="blue">{ROLE_LABELS[currentUser.role] || currentUser.role}</Tag> : null}
        </div>

        <div className={styles.facts}>
          {facts.map((fact) => {
            const Icon = fact.icon;

            return (
              <div key={fact.label} className={styles.factCard}>
                <div className={styles.factLabel}>
                  <Icon size={16} />
                  <span>{fact.label}</span>
                </div>
                <div className={styles.factValue}>{fact.value}</div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
};

export default ProfilePage;
