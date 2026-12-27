import { Link, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { selectCurrentUser } from '@store/slices/authSlice';
import { setSidebarCollapsed } from '@store/slices/uiSlice';
import { findActive, getSections } from '@/navigation/navigation';
import styles from './AppSidebar.module.scss';

const AppSidebar = ({ collapsed, isMobile = false }) => {
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  const role = useSelector(selectCurrentUser)?.role;

  const sections = getSections(role);
  const activeId = findActive(sections, pathname)?.section.id;

  const handleNavigate = () => {
    if (isMobile) {
      dispatch(setSidebarCollapsed(true));
    }
  };

  const renderLink = ({ id, label, icon: Icon, to }) => (
    <Link
      key={id}
      to={to}
      onClick={handleNavigate}
      title={collapsed ? label : undefined}
      aria-current={id === activeId ? 'page' : undefined}
      className={`${styles.link} ${id === activeId ? styles.active : ''}`}
    >
      <Icon />
      {!collapsed && <span>{label}</span>}
    </Link>
  );

  return (
    <aside className={`${styles.sidebar} ${collapsed ? styles.collapsed : ''} ${isMobile ? styles.mobile : ''}`}>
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
