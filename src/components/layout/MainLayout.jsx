import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { selectSidebarCollapsed, setSidebarCollapsed } from '@store/slices/uiSlice';
import { useKeyboardOpen } from '@hooks/useKeyboardOpen';
import { useStackedTables } from '@hooks/useStackedTables';
import AppHeader from './AppHeader';
import AppSidebar from './AppSidebar';
import MobileNav from './MobileNav';
import SectionTabs from './SectionTabs';
import styles from './MainLayout.module.scss';

// Создание и правка: внизу свои кнопки «Отмена / Сохранить», вторая полоса мешает.
const FORM_PATH = /\/(create|edit)(\/|$)/;

const MainLayout = () => {
  const dispatch = useDispatch();
  const collapsed = useSelector(selectSidebarCollapsed);
  const mainRef = useRef(null);
  const contentRef = useRef(null);
  const keyboardOpen = useKeyboardOpen();
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= 767);

  const showMobileNav = isMobile && !keyboardOpen && !FORM_PATH.test(pathname);

  useStackedTables(mainRef);

  // Новый экран открывается с начала: прокручивается общая колонка, и без
  // этого следующий раздел открывался с середины.
  useEffect(() => {
    if (navigationType !== 'POP' && contentRef.current) contentRef.current.scrollTop = 0;
  }, [pathname, navigationType]);

  // Ширина экрана: телефон — нижняя панель вместо меню, планшет — только иконки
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
    <div className={`${styles.container} ${showMobileNav ? styles.withNav : ''}`}>
      {isMobile ? null : <AppSidebar collapsed={collapsed} />}
      <div className={styles.content} ref={contentRef}>
        <AppHeader />
        <main className={styles.main} ref={mainRef}>
          <div className={styles.mainContent}>
            <SectionTabs />
            <Outlet />
          </div>
        </main>
      </div>
      {/* Пока открыта клавиатура, панель закрывала бы поле ввода. */}
      {showMobileNav ? <MobileNav /> : null}
    </div>
  );
};

export default MainLayout;
