import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

// Загружаем public/sw.js в песочницу с поддельным окружением service worker.
const loadWorker = ({ fetchResponse } = {}) => {
  const listeners = {};
  const cachePut = vi.fn();
  const sandbox = {
    URL,
    Promise,
    console,
    self: {
      location: { origin: 'https://pos.bsc.kg' },
      addEventListener: (type, handler) => {
        listeners[type] = handler;
      },
      skipWaiting: vi.fn(),
      clients: { claim: vi.fn() },
    },
    caches: {
      open: vi.fn(async () => ({ put: cachePut, addAll: vi.fn() })),
      match: vi.fn(async () => undefined),
      keys: vi.fn(async () => []),
      delete: vi.fn(),
    },
    fetch: vi.fn(async () => fetchResponse),
  };
  vm.createContext(sandbox);
  vm.runInContext(readFileSync('public/sw.js', 'utf8'), sandbox);
  return { listeners, cachePut, sandbox };
};

const fetchEvent = (path, mode = 'navigate') => ({
  request: { method: 'GET', url: `https://pos.bsc.kg${path}`, mode },
  respondWith: vi.fn(),
});

const response = (status, contentType) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: () => contentType },
  clone() {
    return this;
  },
});

describe('service worker', () => {
  it.each(['/download/KAMPA-Setup.exe', '/download/latest.yml', '/api/v1/sales/', '/admin/', '/media/p.png'])(
    'не перехватывает %s — ответ отдаёт сервер',
    (path) => {
      const { listeners } = loadWorker();
      const event = fetchEvent(path);

      listeners.fetch(event);

      expect(event.respondWith).not.toHaveBeenCalled();
    }
  );

  it('страницы приложения по-прежнему обслуживает (работа при плохой связи)', () => {
    const { listeners } = loadWorker({ fetchResponse: response(200, 'text/html') });
    const event = fetchEvent('/cashier');

    listeners.fetch(event);

    expect(event.respondWith).toHaveBeenCalled();
  });

  it('нормальная HTML-страница кешируется, ошибка 404 — нет', async () => {
    for (const [status, cached] of [
      [200, true],
      [404, false],
    ]) {
      const { listeners, cachePut } = loadWorker({ fetchResponse: response(status, 'text/html') });
      const event = fetchEvent('/products');
      listeners.fetch(event);
      await event.respondWith.mock.calls[0][0];
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(cachePut.mock.calls.length > 0).toBe(cached);
    }
  });

  it('файл (не HTML) в кеш страниц не попадает', async () => {
    const { listeners, cachePut } = loadWorker({ fetchResponse: response(200, 'application/pdf') });
    const event = fetchEvent('/files/report.pdf');
    listeners.fetch(event);
    await event.respondWith.mock.calls[0][0];
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(cachePut).not.toHaveBeenCalled();
  });
});
