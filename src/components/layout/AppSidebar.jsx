import { Link, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { selectCurrentUser } from '@store/slices/authSlice';
import { findActive, getNavRole, getSections } from '@/navigation/navigation';
import styles from './AppSidebar.module.scss';

const AppSidebar = ({ collapsed }) => {
  const { pathname } = useLocation();
  const role = getNavRole(useSelector(selectCurrentUser));

  const sections = getSections(role);
  const activeId = findActive(sections, pathname)?.section.id;

  const renderLink = ({ id, label, icon: Icon, to }) => (
    <Link
      key={id}
      to={to}
      title={collapsed ? label : undefined}
      aria-current={id === activeId ? 'page' : undefined}
      className={`${styles.link} ${id === activeId ? styles.active : ''}`}
    >
      <Icon />
      {!collapsed && <span>{label}</span>}
    </Link>
  );

  return (
    <aside className={`${styles.sidebar} ${collapsed ? styles.collapsed : ''}`}>
      <div className={styles.logo}>
        <span>{collapsed ? 'КМ' : 'КАМПА'}</span>
      </div>

      <nav className={styles.nav} aria-label="Главное меню">
        {sections.filter((section) => !section.footer).map(renderLink)}
        <div className={styles.footer}>{sections.filter((section) => section.footer).map(renderLink)}</div>
      </nav>
    </aside>
  );
};

export default AppSidebar;
