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

  // Ширина экрана: телефон — меню выезжает поверх, планшет — только иконки
  // (иначе меню съедает треть экрана), компьютер — полное меню.
  // Сворачиваем лишь при переходе в другую ширину, чтобы не спорить
  // с пользователем, который сам раскрыл меню кнопкой.
  const layoutRef = useRef(null);

  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      const mobile = width <= 767;
      const layout = mobile ? 'mobile' : width <= 1024 ? 'tablet' : 'desktop';
      setIsMobile(mobile);

      if (layout !== layoutRef.current) {
        if (layout !== 'desktop') {
          dispatch(setSidebarCollapsed(true));
        } else if (layoutRef.current) {
          dispatch(setSidebarCollapsed(false));
        }
        layoutRef.current = layout;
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
