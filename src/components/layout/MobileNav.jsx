import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Drawer } from 'antd';
import { LogOut, Menu as MenuIcon, Moon, Sun, User } from 'lucide-react';
import { selectTheme, setTheme } from '@store/slices/uiSlice';
import { logout, selectCurrentUser } from '@store/slices/authSlice';
import { findActive, getMobileSections, getNavRole, getSections } from '@/navigation/navigation';
import styles from './MobileNav.module.scss';

/** Нижняя панель телефона: главные разделы роли и «Ещё» со всем остальным. */
const MobileNav = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const user = useSelector(selectCurrentUser);
  const isDark = useSelector(selectTheme) === 'dark';
  const [open, setOpen] = useState(false);

  const activeId = findActive(getSections(getNavRole(user)), pathname)?.section.id;
  const { main, more } = getMobileSections(getNavRole(user));
  const isMoreActive = more.some(({ id }) => id === activeId) || pathname === '/profile';

  // Переход мог случиться и кнопкой «Назад» телефона — лист не должен остаться открытым.
  useEffect(() => setOpen(false), [pathname]);

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  const name = user?.full_name || `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || user?.email || 'Профиль';

  return (
    <>
      <nav className={styles.nav} aria-label="Главное меню">
        {main.map(({ id, label, icon: Icon, to }) => (
          <Link
            key={id}
            to={to}
            aria-current={id === activeId ? 'page' : undefined}
            className={`${styles.item} ${id === activeId ? styles.active : ''}`}
          >
            <Icon />
            <span>{label}</span>
          </Link>
        ))}
        <button
          type="button"
          className={`${styles.item} ${isMoreActive ? styles.active : ''}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <MenuIcon />
          <span>Ещё</span>
        </button>
      </nav>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        placement="bottom"
        height="auto"
        closable={false}
        title={null}
        aria-label="Все разделы"
        rootClassName="bottom-sheet"
      >
        {more.length > 0 && (
          <div className={styles.grid}>
            {more.map(({ id, label, icon: Icon, to }) => (
              <Link
                key={id}
                to={to}
                onClick={() => setOpen(false)}
                className={`${styles.tile} ${id === activeId ? styles.tileActive : ''}`}
              >
                <Icon />
                <span>{label}</span>
              </Link>
            ))}
          </div>
        )}
        <div className={styles.list}>
          <Link to="/profile" className={styles.row} onClick={() => setOpen(false)}>
            <User />
            <span>{name}</span>
          </Link>
          <button type="button" className={styles.row} onClick={() => dispatch(setTheme(isDark ? 'light' : 'dark'))}>
            {isDark ? <Sun /> : <Moon />}
            <span>{isDark ? 'Светлая тема' : 'Тёмная тема'}</span>
          </button>
          <button type="button" className={`${styles.row} ${styles.danger}`} onClick={handleLogout}>
            <LogOut />
            <span>Выйти</span>
          </button>
        </div>
      </Drawer>
    </>
  );
};

export default MobileNav;
