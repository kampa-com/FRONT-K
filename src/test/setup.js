import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { ConfigProvider } from 'antd';

// Как в App.jsx: message и Modal.confirm рисуются вне дерева React. Без holderRender
// antd предупреждает в консоль, если на странице есть своя тема (касса).
ConfigProvider.config({ holderRender: (children) => children });

// jsdom подменяет AbortController своей реализацией, а Request/fetch остаются
// нодовскими (undici) — и undici отклоняет «чужой» signal с TypeError.
// RTK Query всегда передаёт signal, поэтому в тестах его отбрасываем:
// прерывание запросов мы не проверяем, а без шима не работает ни один запрос.
const NativeRequest = globalThis.Request;

class TestRequest extends NativeRequest {
  constructor(input, init) {
    if (init && 'signal' in init) {
      const rest = { ...init };
      delete rest.signal;
      super(input, rest);
      return;
    }

    super(input, init);
  }
}

globalThis.Request = TestRequest;

// jsdom не реализует matchMedia — без него падают antd Grid и наши медиа-хуки.
const createMatchMedia = (width) => (query) => {
  const maxWidth = /max-width:\s*(\d+)px/.exec(query);
  const minWidth = /min-width:\s*(\d+)px/.exec(query);
  const matches =
    (maxWidth ? width <= Number(maxWidth[1]) : true) &&
    (minWidth ? width >= Number(minWidth[1]) : true);

  return {
    matches,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  };
};

// Помощник для тестов адаптивности: задаёт ширину «экрана» и matchMedia под неё.
export const setViewportWidth = (width) => {
  window.innerWidth = width;
  window.innerHeight = 800;
  window.matchMedia = vi.fn().mockImplementation(createMatchMedia(width));
  window.dispatchEvent(new Event('resize'));
};

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  setViewportWidth(1440);
  window.ResizeObserver = ResizeObserverStub;
  globalThis.ResizeObserver = ResizeObserverStub;
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  // restoreAllMocks не откатывает stubGlobal — без этого подменённый fetch течёт в соседние тесты.
  vi.unstubAllGlobals();
});
