import { configureStore } from '@reduxjs/toolkit';
import { apiSlice } from '@api/apiSlice';
import authReducer from './slices/authSlice';
import uiReducer from './slices/uiSlice';

export const store = configureStore({
  reducer: {
    [apiSlice.reducerPath]: apiSlice.reducer,
    auth: authReducer,
    ui: uiReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(apiSlice.middleware),
  // import.meta.env — штатный способ Vite; process в браузере не существует.
  devTools: import.meta.env.DEV,
});
