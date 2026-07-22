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
    borderRadius: 8,
    fontSize: 14,
  },
  components: {
    // Кнопки — Deep Ocean Blue (по просьбе), отдельно от медного акцента ссылок.
    Button: {
      colorPrimary: '#0b2a4a',
      colorPrimaryHover: '#12395f',
      colorPrimaryActive: '#081f38',
      colorPrimaryBorder: '#1c4a78',
      primaryShadow: '0 2px 8px rgba(11, 42, 74, 0.5)',
    },
    Table: {
      headerBg: '#1b1f24',
      headerColor: '#b7bdc6',
      rowHoverBg: '#21262c',
    },
    Segmented: {
      itemSelectedBg: '#3e7cb1',
      itemSelectedColor: '#0d0f12',
    },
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
