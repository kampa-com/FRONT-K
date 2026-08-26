import { combineReducers } from '@reduxjs/toolkit';
import { apiSlice } from '@api/apiSlice';
import authReducer, { logout, setCredentials } from './slices/authSlice';
import uiReducer from './slices/uiSlice';

const appReducer = combineReducers({
  [apiSlice.reducerPath]: apiSlice.reducer,
  auth: authReducer,
  ui: uiReducer,
});

const userIdOf = (user) => (user && user.id !== undefined ? user.id : null);

/**
 * Сменился человек за экраном — кэш RTK Query обязан обнулиться.
 *
 * logout чистил только state.auth, а кэш запросов оставался в сторе: на общем
 * POS-терминале следующий кассир получал из кэша профиль и роль предыдущего
 * (useLazyGetCurrentUserQuery не форсирует рефетч), а через вход от имени
 * клиента утекали данные другого арендатора.
 *
 * Обновление токена сюда не попадает: там setCredentials приходит с тем же
 * пользователем, и сбрасывать кэш незачем.
 */
export const rootReducer = (state, action) => {
  const identityChanged =
    action.type === logout.type ||
    (action.type === setCredentials.type &&
      userIdOf(state?.auth?.user) !== null &&
      userIdOf(action.payload?.user) !== null &&
      userIdOf(state.auth.user) !== userIdOf(action.payload.user));

  if (identityChanged && state) {
    return appReducer({ ...state, [apiSlice.reducerPath]: undefined }, action);
  }

  return appReducer(state, action);
};

export default rootReducer;
