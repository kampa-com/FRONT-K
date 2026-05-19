import { Link } from 'react-router-dom';
import { Card } from '@components/ui';
import styles from './QuickNav.module.scss';

const navLinks = [
  { to: '/sales', label: 'Продажи' },
  { to: '/purchases', label: 'Закупки' },
  { to: '/purchases/deliveries', label: 'Мои доставки' },
  { to: '/purchases/receiving', label: 'Приёмка' },
  { to: '/products', label: 'Товары' },
  { to: '/customers', label: 'Клиенты' },
  { to: '/suppliers', label: 'Поставщики' },
  { to: '/finance', label: 'Финансы' },
  { to: '/reports', label: 'Отчеты' },
  { to: '/users', label: 'Пользователи' },
  { to: '/companies', label: 'Компании' },
  { to: '/warehouses', label: 'Склады' },
];

const QuickNav = () => {
  return (
    <Card title="Быстрый переход">
      <div className={styles.grid}>
        {navLinks.map((link) => (
          <Link to={link.to} key={link.to} className={styles.link}>
            {link.label}
          </Link>
        ))}
      </div>
    </Card>
  );
};

export default QuickNav;
