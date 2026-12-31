import { useState } from 'react';
import { Modal } from 'antd';
import { LogOut, Menu as MenuIcon, Moon, Plus, Sun, User } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { selectTheme, setTheme, toggleSidebar } from '@store/slices/uiSlice';
import { logout, selectCurrentUser } from '@store/slices/authSlice';
import { Button, DropdownMenu } from '@/components/ui';
import { getCreateActions, getNavRole } from '@/navigation/navigation';
import UserCreateForm from '@pages/users/UserCreateForm';
import QuickSearch from './QuickSearch';
import styles from './AppHeader.module.scss';

const AppHeader = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const currentUser = useSelector(selectCurrentUser);
  const isDark = useSelector(selectTheme) === 'dark';
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const closeUserModal = () => setIsUserModalOpen(false);
  const themeLabel = isDark ? 'Включить светлую тему' : 'Включить тёмную тему';

  const createMenu = {
    items: getCreateActions(getNavRole(currentUser)).map(({ label, to, icon: Icon, modal }) => ({
      key: to,
      icon: <Icon size={16} />,
      label,
      onClick: () => (modal === 'user' ? setIsUserModalOpen(true) : navigate(to)),
    })),
  };

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  const displayName =
    currentUser?.full_name ||
    `${currentUser?.first_name || ''} ${currentUser?.last_name || ''}`.trim() ||
    currentUser?.name ||
    currentUser?.email ||
    'Пользователь';

  const userMenu = {
    items: [
      {
        key: 'profile',
        icon: <User size={16} />,
        label: 'Профиль',
        onClick: () => navigate('/profile'),
      },
      {
        type: 'divider',
      },
      {
        key: 'logout',
        icon: <LogOut size={16} />,
        label: 'Выйти',
        onClick: handleLogout,
      },
    ],
  };

  return (
    <header className={styles.header}>
      <Button variant="ghost" size="icon" className={styles.menuButton} aria-label="Меню" onClick={() => dispatch(toggleSidebar())}>
        <MenuIcon />
      </Button>
      <Link to="/" className={styles.brand}>
        КАМПА
      </Link>

      <QuickSearch />

      <div className={styles.right}>
        {createMenu.items.length > 0 && (
          <DropdownMenu menu={createMenu} trigger={['click']}>
            <Button variant="outline" className={styles.create} aria-label="Создать">
              <Plus size={18} />
              <span>Создать</span>
            </Button>
          </DropdownMenu>
        )}
        <Button
          variant="ghost"
          size="icon"
          className={styles.themeToggle}
          aria-label={themeLabel}
          title={themeLabel}
          onClick={() => dispatch(setTheme(isDark ? 'light' : 'dark'))}
        >
          {isDark ? <Sun size={18} /> : <Moon size={18} />}
        </Button>
        <DropdownMenu menu={userMenu} trigger={['click']}>
          <Button variant="ghost" className={styles.userButton}>
            <span className={styles.userName}>{displayName}</span>
          </Button>
        </DropdownMenu>
      </div>

      <Modal
        open={isUserModalOpen}
        onCancel={closeUserModal}
        title="Новый сотрудник"
        footer={null}
        maskClosable={false}
        destroyOnHidden
        width={720}
      >
        {/* Окно открывается и поверх кассы: её горячие клавиши не должны срабатывать при вводе. */}
        <div onKeyDown={(event) => event.key !== 'Escape' && event.stopPropagation()}>
          <UserCreateForm onSuccess={closeUserModal} onCancel={closeUserModal} />
        </div>
      </Modal>
    </header>
  );
};

export default AppHeader;
