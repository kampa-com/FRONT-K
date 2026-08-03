import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { store } from '@store/store';
// Inter — фирменный шрифт. Хостим у себя, а не тянем с Google Fonts:
// касса должна открываться и без интернета.
// Вариативная версия: один файл на все начертания 100–900 вместо четырёх
// отдельных весов, каждый из которых тянул 7 наборов символов (56 файлов).
import '@fontsource-variable/inter/wght.css';
import App from './App.jsx';
import './assets/styles/global.scss';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </React.StrictMode>
);

// Service worker — только в проде. В dev он кеширует модули Vite (cache-first)
// и отдаёт их вместо свежих, поэтому правки в коде не видны без ручной чистки кеша.
if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch((error) => {
        console.error('Service worker registration failed:', error);
      });
    });
  } else {
    // Снимаем воркер, который успел установиться раньше, вместе с его кешами.
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      registrations.forEach((registration) => registration.unregister());
    });

    if ('caches' in window) {
      caches.keys().then((keys) => keys.forEach((key) => caches.delete(key)));
    }
  }
}
