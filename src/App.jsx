import { useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { App as AntApp, ConfigProvider, theme } from 'antd';
import { router } from '@routes';

// Тёмная тема Ant Design под фирменную палитру (Copper Gold акцент на Carbon Black).
// Управляет всеми antd-поверхностями: дропдауны, модалки, таблицы, пагинация.
const antdTheme = {
  algorithm: theme.darkAlgorithm,
  token: {
    colorPrimary: '#3e7cb1',
    colorInfo: '#3e7cb1',
    colorLink: '#3e7cb1',
    colorLinkHover: '#5590c5',
    colorSuccess: '#34d399',
    colorWarning: '#fbbf24',
    colorError: '#f87171',
    colorBgBase: '#0d0f12',
    colorTextBase: '#e6e1d6',
    colorBgContainer: '#15181d',
    colorBgElevated: '#1b1f24',
    colorBorder: '#2a2e33',
    colorBorderSecondary: '#21262c',
    borderRadius: 10,
    borderRadiusLG: 14,
    borderRadiusSM: 6,
    fontSize: 14,
    fontFamily:
      "'Inter Variable', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Helvetica Neue', sans-serif",
    // Анимации короткие: касса должна ощущаться мгновенной, а не «плавной».
    motionDurationMid: '0.18s',
    motionDurationSlow: '0.2s',
    controlHeight: 40,
  },
  components: {
    // Кнопки — Deep Ocean Blue (по просьбе), отдельно от медного акцента ссылок.
    Button: {
      colorPrimary: '#1c4a78',
      colorPrimaryHover: '#255d94',
      colorPrimaryActive: '#143a60',
      colorPrimaryBorder: '#255d94',
      primaryShadow: '0 2px 10px rgba(11, 42, 74, 0.55)',
      // Обычная кнопка в тёмной теме почти сливалась с фоном: даём ей
      // поверхность и видимую границу, чтобы читалась как кнопка.
      defaultBg: '#21262c',
      defaultColor: '#e6e1d6',
      defaultBorderColor: '#3a3f46',
      defaultHoverBg: '#2a2e33',
      // Не чистый белый: на Carbon Black он бьёт по глазам, а в палитре
      // роль «самого светлого» держит Sand White.
      defaultHoverColor: '#f2eee7',
      defaultHoverBorderColor: '#5a6169',
      defaultShadow: 'none',
      fontWeight: 500,
      controlHeight: 40,
      controlHeightLG: 48,
      paddingInline: 18,
      paddingInlineLG: 28,
    },
    Table: {
      headerBg: '#1b1f24',
      headerColor: '#b7bdc6',
      rowHoverBg: '#21262c',
    },
    Segmented: {
      itemSelectedBg: '#0b2a4a',
      itemSelectedColor: '#e6e1d6',
      itemHoverBg: '#21262c',
      trackBg: '#15181d',
      controlHeight: 40,
    },
    // Высоту полей задаём только общим token.controlHeight выше.
    // Переопределять её для Input/Select нельзя: у составных полей
    // (Input.Search, поля с кнопкой) внутренняя часть перестаёт совпадать
    // с обёрткой и вылезает за рамку.
    // Карточка — основная поверхность приложения. Заголовок спокойный:
    // иерархию держат суммы и кнопки, а не подписи к блокам.
    Card: {
      paddingLG: 28,
      headerFontSize: 18,
      headerHeight: 60,
      headerBg: 'transparent',
      colorBorderSecondary: '#2a2e33',
      boxShadowTertiary: '0 4px 16px -4px rgba(0, 0, 0, 0.5)',
    },
    Modal: { borderRadiusLG: 14 },
  },
};

function App() {
  useEffect(() => {
    const handleWheel = (event) => {
      const activeElement = document.activeElement;

      if (!(activeElement instanceof HTMLInputElement)) {
        return;
      }

      const isNumericInput =
        activeElement.type === 'number' ||
        activeElement.classList.contains('ant-input-number-input');

      if (!isNumericInput) {
        return;
      }

      const wheelTarget = event.target;
      if (!(wheelTarget instanceof Element) || !wheelTarget.closest('input')) {
        return;
      }

      if (wheelTarget !== activeElement) {
        return;
      }

      activeElement.blur();
    };

    window.addEventListener('wheel', handleWheel, { capture: true, passive: true });

    return () => {
      window.removeEventListener('wheel', handleWheel, { capture: true });
    };
  }, []);

  return (
    <ConfigProvider theme={antdTheme}>
      <AntApp>
        <RouterProvider router={router} />
      </AntApp>
    </ConfigProvider>
  );
}

export default App;
