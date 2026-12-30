import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Modal } from 'antd';
import { Search } from 'lucide-react';
import { selectCurrentUser } from '@store/slices/authSlice';
import { getNavRole, searchNavigation } from '@/navigation/navigation';
import styles from './QuickSearch.module.scss';

/** Поиск по разделам и действиям: для тех, кто не помнит, где что лежит. */
const QuickSearch = () => {
  const navigate = useNavigate();
  const role = getNavRole(useSelector(selectCurrentUser));
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const results = useMemo(() => searchNavigation(role, query), [role, query]);

  const show = () => {
    setQuery('');
    setCursor(0);
    setOpen(true);
  };

  useEffect(() => {
    const onKeyDown = (event) => {
      // По code, а не key: в русской раскладке на той же клавише «л».
      if ((event.ctrlKey || event.metaKey) && event.code === 'KeyK') {
        event.preventDefault();
        show();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    listRef.current?.children[cursor]?.scrollIntoView?.({ block: 'nearest' });
  }, [cursor]);

  const go = (entry) => {
    if (!entry) return;
    setOpen(false);
    navigate(entry.to);
  };

  const handleKeyDown = (event) => {
    // Окно поверх кассы: F9 и Esc не должны дойти до её горячих клавиш.
    if (event.key !== 'Escape') event.stopPropagation();
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setCursor((prev) => (results.length ? (prev + step + results.length) % results.length : 0));
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      go(results[cursor]);
    }
  };

  return (
    <>
      <button type="button" className={styles.trigger} onClick={show} aria-label="Найти раздел или действие">
        <Search size={18} />
        <span>Найти раздел или действие</span>
        <kbd>Ctrl K</kbd>
      </button>

      <Modal
        open={open}
        onCancel={() => setOpen(false)}
        afterOpenChange={(visible) => visible && inputRef.current?.focus()}
        footer={null}
        closable={false}
        destroyOnHidden
        width={560}
        wrapClassName="modal-top"
        style={{ top: 80 }}
      >
        <div className={styles.field}>
          <Search size={18} aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setCursor(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Например: долг, приход, этикетки"
            aria-label="Поиск по программе"
            autoComplete="off"
          />
        </div>

        {results.length ? (
          <ul className={styles.results} ref={listRef}>
            {results.map((entry, index) => {
              const Icon = entry.icon;
              return (
                <li key={`${entry.to}-${entry.label}`}>
                  <button
                    type="button"
                    className={`${styles.result} ${index === cursor ? styles.current : ''}`}
                    onMouseMove={() => setCursor(index)}
                    onClick={() => go(entry)}
                  >
                    <Icon size={18} />
                    <span>{entry.label}</span>
                    <small>{entry.hint}</small>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className={styles.empty}>Такого раздела нет. Попробуйте другое слово, например «товар» или «деньги».</p>
        )}
      </Modal>
    </>
  );
};

export default QuickSearch;
