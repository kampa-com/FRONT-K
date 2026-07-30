import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { App as AntApp, ConfigProvider } from 'antd';
import { render } from '@testing-library/react';
import { createTestStore } from './apiHarness';

const authenticated = (role) => ({
  auth: {
    user: { id: 1, role, email: 'user@kampa.kg' },
    accessToken: 'access-1',
    refreshToken: 'refresh-1',
    isAuthenticated: true,
  },
});

/**
 * Рендер страницы со всем окружением приложения: store, роутер, antd.
 * role: роль текущего пользователя (null — неавторизованный).
 */
export const renderWithProviders = (
  ui,
  { role = 'company_admin', route = '/', routes = [], store: providedStore } = {}
) => {
  const store =
    providedStore ||
    createTestStore(
      role
        ? authenticated(role)
        : { auth: { user: null, accessToken: null, refreshToken: null, isAuthenticated: false } }
    );

  const result = render(
    <Provider store={store}>
      <ConfigProvider>
        <AntApp>
          <MemoryRouter initialEntries={[route]}>
            <Routes>
              <Route path={route.split('?')[0]} element={ui} />
              {routes.map((extra) => (
                <Route key={extra.path} path={extra.path} element={extra.element} />
              ))}
            </Routes>
          </MemoryRouter>
        </AntApp>
      </ConfigProvider>
    </Provider>
  );

  return { ...result, store };
};
