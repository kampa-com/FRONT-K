import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { selectCurrentUser } from '@store/slices/authSlice';
import { findActive, getNavRole, getSections } from '@/navigation/navigation';
import styles from './SectionTabs.module.scss';

// Вкладки раздела. Показываем только на самих страницах раздела: в карточке
// документа или форме есть «Назад», и лишний ряд ссылок там отвлекает.
const SectionTabs = () => {
  const { pathname } = useLocation();
  const role = getNavRole(useSelector(selectCurrentUser));
  const activeRef = useRef(null);
  const active = findActive(getSections(role), pathname);
  const isVisible = active && active.section.pages.length > 1 && active.page.to === pathname;

  // На телефоне ряд прокручивается вбок — открытая вкладка должна быть видна.
  useEffect(() => {
    activeRef.current?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }, [pathname]);

  if (!isVisible) return null;

  return (
    <nav className={styles.tabs} aria-label={`Раздел «${active.section.label}»`}>
      {active.section.pages.map((page) => {
        const isActive = page.to === active.page.to;
        return (
          <Link
            key={page.to}
            ref={isActive ? activeRef : undefined}
            to={page.to}
            aria-current={isActive ? 'page' : undefined}
            className={`${styles.tab} ${isActive ? styles.active : ''}`}
          >
            {page.label}
          </Link>
        );
      })}
    </nav>
  );
};

export default SectionTabs;
