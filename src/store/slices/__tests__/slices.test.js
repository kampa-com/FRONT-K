import { describe, expect, it, vi } from 'vitest';
import authReducer, { logout, setAccessToken, setCredentials, updateUser } from '../authSlice';
import uiReducer, {
  addNotification,
  clearNotifications,
  removeNotification,
  setSidebarCollapsed,
  setTheme,
  toggleSidebar,
} from '../uiSlice';

const loggedIn = {
  user: { id: 1, role: 'manager' },
  accessToken: 'access-1',
  refreshToken: 'refresh-1',
  isAuthenticated: true,
};

describe('authSlice', () => {
  it('сохраняет сессию в state и localStorage', () => {
    const state = authReducer(undefined, setCredentials(loggedIn));

    expect(state.isAuthenticated).toBe(true);
    expect(localStorage.getItem('accessToken')).toBe('access-1');
    expect(localStorage.getItem('refreshToken')).toBe('refresh-1');
    expect(JSON.parse(localStorage.getItem('user'))).toEqual({ id: 1, role: 'manager' });
  });

  it('не пишет пустого пользователя в localStorage', () => {
    authReducer(undefined, setCredentials({ ...loggedIn, user: null }));
    expect(localStorage.getItem('user')).toBeNull();
  });

  it('logout полностью чистит сессию', () => {
    const state = authReducer(loggedIn, logout());

    expect(state).toEqual({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false });
    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
  });

  it('updateUser мержит поля, setAccessToken обновляет только токен', () => {
    const updated = authReducer(loggedIn, updateUser({ first_name: 'Нурдан' }));
    expect(updated.user).toEqual({ id: 1, role: 'manager', first_name: 'Нурдан' });

    const refreshed = authReducer(loggedIn, setAccessToken('access-2'));
    expect(refreshed.accessToken).toBe('access-2');
    expect(refreshed.refreshToken).toBe('refresh-1');
  });

  it('не падает на битом JSON пользователя в localStorage', async () => {
    localStorage.setItem('user', '{битый json');
    // Модуль читает localStorage на этапе инициализации
    vi.resetModules();
    const freshModule = await import('../authSlice');

    expect(freshModule.default(undefined, { type: 'init' }).user).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
  });
});

describe('uiSlice', () => {
  it('управляет сайдбаром', () => {
    const collapsed = uiReducer(undefined, toggleSidebar());
    expect(collapsed.sidebarCollapsed).toBe(true);
    expect(uiReducer(collapsed, setSidebarCollapsed(false)).sidebarCollapsed).toBe(false);
  });

  it('сохраняет тему в localStorage', () => {
    expect(uiReducer(undefined, setTheme('dark')).theme).toBe('dark');
    expect(localStorage.getItem('theme')).toBe('dark');
  });

  it('добавляет и удаляет уведомления', () => {
    const withOne = uiReducer(undefined, addNotification({ text: 'ок' }));
    expect(withOne.notifications).toHaveLength(1);

    const removed = uiReducer(withOne, removeNotification(withOne.notifications[0].id));
    expect(removed.notifications).toHaveLength(0);

    expect(uiReducer(withOne, clearNotifications()).notifications).toEqual([]);
  });
});
