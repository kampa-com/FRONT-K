import { createSlice } from '@reduxjs/toolkit';
import { normalizeTheme } from '@/theme/palette';

const initialState = {
  sidebarCollapsed: false,
  theme: normalizeTheme(localStorage.getItem('theme')),
  language: localStorage.getItem('language') || 'ru',
  notificationsEnabled: localStorage.getItem('notificationsEnabled') !== 'false',
  notifications: [],
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleSidebar: (state) => {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    setSidebarCollapsed: (state, action) => {
      state.sidebarCollapsed = action.payload;
    },
    setTheme: (state, action) => {
      state.theme = action.payload;
      localStorage.setItem('theme', action.payload);
    },
    setLanguage: (state, action) => {
      state.language = action.payload;
      localStorage.setItem('language', action.payload);
    },
    setNotificationsEnabled: (state, action) => {
      state.notificationsEnabled = Boolean(action.payload);
      localStorage.setItem('notificationsEnabled', String(state.notificationsEnabled));
    },
    addNotification: (state, action) => {
      // Date.now() давал одинаковый id двум уведомлениям из одного ответа
      // сервера, и removeNotification гасил сразу оба.
      state.nextNotificationId = (state.nextNotificationId || 0) + 1;
      state.notifications.push({
        id: `n-${state.nextNotificationId}`,
        ...action.payload,
      });
    },
    removeNotification: (state, action) => {
      state.notifications = state.notifications.filter(
        (notification) => notification.id !== action.payload
      );
    },
    clearNotifications: (state) => {
      state.notifications = [];
    },
  },
});

export const {
  toggleSidebar,
  setSidebarCollapsed,
  setTheme,
  setLanguage,
  setNotificationsEnabled,
  addNotification,
  removeNotification,
  clearNotifications,
} = uiSlice.actions;

export const selectSidebarCollapsed = (state) => state.ui.sidebarCollapsed;
export const selectNotificationsEnabled = (state) => state.ui.notificationsEnabled;
export const selectTheme = (state) => state.ui.theme;
export const selectLanguage = (state) => state.ui.language;
export const selectNotifications = (state) => state.ui.notifications;

export default uiSlice.reducer;
