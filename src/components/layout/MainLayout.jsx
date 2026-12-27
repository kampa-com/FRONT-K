import { useEffect, useRef, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { selectSidebarCollapsed, setSidebarCollapsed } from '@store/slices/uiSlice';
import { useStackedTables } from '@hooks/useStackedTables';
import AppHeader from './AppHeader';
import AppSidebar from './AppSidebar';
import SectionTabs from './SectionTabs';
import styles from './MainLayout.module.scss';

const MainLayout = () => {
  const dispatch = useDispatch();
  const collapsed = useSelector(selectSidebarCollapsed);
  const mainRef = useRef(null);
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= 767);

  useStackedTables(mainRef);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 767;
      setIsMobile(mobile);

      if (mobile) {
        dispatch(setSidebarCollapsed(true));
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    return () => window.removeEventListener('resize', handleResize);
  }, [dispatch]);

  return (
    <div className={styles.container}>
      <AppSidebar collapsed={collapsed} isMobile={isMobile} />
      {isMobile && !collapsed ? (
        <button
          type="button"
          className={styles.backdrop}
          aria-label="Закрыть меню"
          onClick={() => dispatch(setSidebarCollapsed(true))}
        />
      ) : null}
      <div className={styles.content}>
        <AppHeader />
        <main className={styles.main} ref={mainRef}>
          <div className={styles.mainContent}>
            <SectionTabs />
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default MainLayout;
