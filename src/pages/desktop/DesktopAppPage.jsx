import { useEffect, useState } from 'react';
import { Spin } from 'antd';
import { CheckCircle2, Download, Monitor, Printer, RefreshCw, WifiOff } from 'lucide-react';
import { Card } from '@/components/ui';
import {
  DESKTOP_DOWNLOAD_URL,
  fetchDesktopRelease,
  formatFileSize,
  isDesktopApp,
} from '@/utils/desktopApp';
import styles from './DesktopAppPage.module.scss';

const FEATURES = [
  {
    icon: Printer,
    title: 'Чеки и этикетки печатаются сами',
    text: 'Печать на чековый принтер и принтер этикеток встроена — ничего отдельно ставить не нужно.',
  },
  {
    icon: Monitor,
    title: 'Своё окно на весь экран',
    text: 'Ярлык на рабочем столе, без адресной строки и вкладок браузера. F11 — во весь экран.',
  },
  {
    icon: RefreshCw,
    title: 'Обновляется само',
    text: 'Новая версия скачивается в фоне и ставится при следующем запуске.',
  },
  {
    icon: WifiOff,
    title: 'Понятно, когда нет интернета',
    text: 'Покажет «Нет связи» и откроет кассу само, как только связь вернётся.',
  },
];

const STEPS = [
  'Подключите принтеры по USB и установите драйвер чекового принтера.',
  'Нажмите «Скачать для Windows» и откройте скачанный файл.',
  'Если Windows предупредит о неизвестном издателе — «Подробнее» → «Выполнить в любом случае».',
  'В открывшихся настройках выберите принтеры, нажмите «Сохранить» и «Тестовый чек».',
];

const formatDate = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('ru-RU') : '';
};

const DesktopAppPage = () => {
  const insideApp = isDesktopApp();
  const [release, setRelease] = useState(null);
  const [state, setState] = useState('loading');

  useEffect(() => {
    let cancelled = false;
    fetchDesktopRelease()
      .then((value) => {
        if (cancelled) return;
        setRelease(value);
        setState('ready');
      })
      .catch(() => {
        if (!cancelled) setState('error');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const details = release
    ? [`Версия ${release.version}`, formatFileSize(release.size), formatDate(release.releaseDate)].filter(Boolean)
    : [];

  return (
    <div className={styles.container}>
      <section className={styles.hero} aria-labelledby="desktop-app-title">
        <div className={styles.appIcon} aria-hidden="true">
          К
        </div>
        <div className={styles.heroText}>
          <h1 id="desktop-app-title" className={styles.title}>
            КАМПА для Windows
          </h1>
          <p className={styles.subtitle}>
            Приложение для кассового компьютера: та же система, но печать чеков и этикеток работает сразу.
          </p>

          {insideApp ? (
            <p className={styles.installed} role="status">
              <CheckCircle2 size={20} aria-hidden="true" />
              Вы уже работаете в приложении. Обновления приходят сами.
            </p>
          ) : (
            <div className={styles.downloadRow}>
              <a className={styles.downloadButton} href={DESKTOP_DOWNLOAD_URL} download>
                <Download size={20} aria-hidden="true" />
                Скачать для Windows
              </a>
              <span className={styles.meta} aria-live="polite">
                {state === 'loading' && <Spin size="small" />}
                {state === 'ready' && details.join(' · ')}
                {state === 'error' && 'Не удалось узнать версию — скачать всё равно можно.'}
              </span>
            </div>
          )}
          <p className={styles.requirements}>Windows 10 или 11, 64-бит. Нужен интернет.</p>
        </div>
      </section>

      <ul className={styles.features}>
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <li key={title} className={styles.feature}>
            <Icon size={22} className={styles.featureIcon} aria-hidden="true" />
            <div>
              <h2 className={styles.featureTitle}>{title}</h2>
              <p className={styles.featureText}>{text}</p>
            </div>
          </li>
        ))}
      </ul>

      {!insideApp && (
        <Card>
          <h2 className={styles.stepsTitle}>Как установить</h2>
          <ol className={styles.steps}>
            {STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className={styles.note}>
            Приложение для Windows. На телефоне и планшете продолжайте работать в браузере — сайт
            адаптирован под маленький экран.
          </p>
        </Card>
      )}
    </div>
  );
};

export default DesktopAppPage;
