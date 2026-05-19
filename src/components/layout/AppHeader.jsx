import { Menu as MenuIcon, User, LogOut } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { toggleSidebar } from '@store/slices/uiSlice';
import { logout, selectCurrentUser } from '@store/slices/authSlice';
import { Button, DropdownMenu } from '@/components/ui';
import styles from './AppHeader.module.scss';

const AppHeader = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const currentUser = useSelector(selectCurrentUser);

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
      <Button variant="ghost" size="icon" onClick={() => dispatch(toggleSidebar())}>
        <MenuIcon />
      </Button>

      <div className={styles.right}>
        <DropdownMenu menu={userMenu}>
          <Button variant="ghost" className={styles.userButton}>
            <span className={styles.userName}>{displayName}</span>
            {currentUser?.email ? <span className={styles.userMeta}>{currentUser.email}</span> : null}
          </Button>
        </DropdownMenu>
      </div>
    </header>
  );
};

export default AppHeader;
