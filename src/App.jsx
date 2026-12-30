import { useEffect, useLayoutEffect } from 'react';
import { useSelector } from 'react-redux';
import { RouterProvider } from 'react-router-dom';
import { App as AntApp, ConfigProvider } from 'antd';
import ruRU from 'antd/locale/ru_RU';
import { router } from '@routes';
import { selectTheme } from '@store/slices/uiSlice';
import { getAntdTheme } from '@/theme/antdTheme';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/useMediaQuery';
import { applyTheme } from '@/theme/applyTheme';

function App() {
  const mode = useSelector(selectTheme);
  const antdTheme = getAntdTheme(mode, useMediaQuery(PHONE_QUERY));

  useLayoutEffect(() => {
    applyTheme(mode);
    // message.success() и Modal.confirm() рисуются вне дерева React и без этого
    // берут стандартную тему antd — уведомления выпадали из оформления.
    ConfigProvider.config({
      holderRender: (children) => (
        <ConfigProvider theme={antdTheme} locale={ruRU}>
          {children}
        </ConfigProvider>
      ),
    });
  }, [mode, antdTheme]);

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
    <ConfigProvider theme={antdTheme} locale={ruRU}>
      <AntApp>
        <RouterProvider router={router} future={{ v7_startTransition: true }} />
      </AntApp>
    </ConfigProvider>
  );
}

export default App;
