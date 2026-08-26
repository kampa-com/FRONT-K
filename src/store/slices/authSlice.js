import { createSlice } from '@reduxjs/toolkit';

// Строки 'undefined'/'null' — это то, что попадает в localStorage при
// setItem(key, undefined). Такой «токен» истинный, поэтому isAuthenticated
// становился true, приложение слало `Bearer undefined`, ловило 401 и
// разлогинивалось по кругу до ручной чистки хранилища.
const isUsableToken = (token) =>
  typeof token === 'string' && token !== '' && token !== 'undefined' && token !== 'null';

const clearStoredSession = () => {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('user');
};

const readStoredSession = () => {
  const accessToken = localStorage.getItem('accessToken');
  const refreshToken = localStorage.getItem('refreshToken');
  const rawUser = localStorage.getItem('user');

  let user = null;
  let userIsCorrupted = false;

  if (rawUser) {
    try {
      user = JSON.parse(rawUser);
    } catch {
      // Оборванная запись: закрыли вкладку в момент setItem, кончилась квота.
      userIsCorrupted = true;
    }
  }

  // Битый профиль при живом токене давал «авторизованную» сессию без роли:
  // ProtectedRoute пропускал, а каждый маршрут с allowedRoles выкидывал на «/».
  // Пользователь застревал в приложении без единого доступного экрана.
  if (userIsCorrupted || !isUsableToken(accessToken)) {
    clearStoredSession();
    return { user: null, accessToken: null, refreshToken: null, isAuthenticated: false };
  }

  return {
    user,
    accessToken,
    refreshToken: isUsableToken(refreshToken) ? refreshToken : null,
    isAuthenticated: true,
  };
};

const initialState = readStoredSession();

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (state, action) => {
      const { user, accessToken, refreshToken } = action.payload || {};

      // Ответ без токенов сессию не создаёт: раньше сюда прилетал ответ
      // impersonate без access, и в localStorage ложилась строка "undefined".
      if (!isUsableToken(accessToken)) {
        return;
      }

      state.user = user ?? null;
      state.accessToken = accessToken;
      state.isAuthenticated = true;
      localStorage.setItem('accessToken', accessToken);

      if (isUsableToken(refreshToken)) {
        state.refreshToken = refreshToken;
        localStorage.setItem('refreshToken', refreshToken);
      }

      if (user) {
        localStorage.setItem('user', JSON.stringify(user));
      } else {
        localStorage.removeItem('user');
      }
    },
    logout: (state) => {
      state.user = null;
      state.accessToken = null;
      state.refreshToken = null;
      state.isAuthenticated = false;

      clearStoredSession();
    },
    updateUser: (state, action) => {
      state.user = { ...state.user, ...action.payload };
      localStorage.setItem('user', JSON.stringify(state.user));
    },
    setAccessToken: (state, action) => {
      if (!isUsableToken(action.payload)) {
        return;
      }
      state.accessToken = action.payload;
      localStorage.setItem('accessToken', action.payload);
    },
  },
});

export const { setCredentials, logout, updateUser, setAccessToken } = authSlice.actions;

export const selectCurrentUser = (state) => state.auth.user;
export const selectIsAuthenticated = (state) => state.auth.isAuthenticated;
export const selectAccessToken = (state) => state.auth.accessToken;
export const selectRefreshToken = (state) => state.auth.refreshToken;

export default authSlice.reducer;
