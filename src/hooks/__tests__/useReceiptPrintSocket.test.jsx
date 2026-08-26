import { Provider } from 'react-redux';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useReceiptPrintSocket,
  getWebSocketPrintUrl,
  getPrintSocketProtocols,
} from '@hooks/useReceiptPrintSocket';
import { createTestStore } from '@/test/apiHarness';

const sockets = [];

class FakeWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;

  constructor(url, protocols) {
    this.url = url;
    this.protocols = protocols;
    this.readyState = FakeWebSocket.CONNECTING;
    sockets.push(this);
  }

  close() {
    this.readyState = 3;
  }

  // Эмуляция ответа сервера
  fail() {
    this.onclose?.({ wasClean: false });
  }

  open() {
    this.readyState = FakeWebSocket.OPEN;
    this.onopen?.();
  }
}

const store = () =>
  createTestStore({
    auth: { user: null, accessToken: 'access-1', refreshToken: 'r', isAuthenticated: true },
  });

const wrapper = ({ children }) => <Provider store={store()}>{children}</Provider>;

describe('useReceiptPrintSocket', () => {
  beforeEach(() => {
    sockets.length = 0;
    vi.stubEnv('VITE_PRINT_SOCKET', 'on');
    vi.stubGlobal('WebSocket', FakeWebSocket);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('без флага VITE_PRINT_SOCKET соединение не открывается', () => {
    // Пока бэкенд не поднял /ws/print/, каждое рукопожатие валится 404
    // и браузер логирует это красным — поэтому по умолчанию сокет выключен.
    vi.stubEnv('VITE_PRINT_SOCKET', '');
    const { result } = renderHook(() => useReceiptPrintSocket(), { wrapper });

    expect(sockets).toHaveLength(0);
    expect(result.current.status).toBe('unavailable');
  });

  it('токен уходит подпротоколом, а не в адресе ws-эндпоинта', () => {
    // JWT в query-строке оседает в логах прокси и в истории соединений.
    expect(getWebSocketPrintUrl()).toContain('/ws/print/');
    expect(getWebSocketPrintUrl()).not.toContain('token');
    expect(getPrintSocketProtocols('abc')).toEqual(['kampa-jwt', 'abc']);
    expect(getPrintSocketProtocols(null)).toBeNull();
  });

  it('открывает сокет с подпротоколом авторизации', () => {
    vi.stubEnv('VITE_PRINT_SOCKET', 'on');
    renderHook(() => useReceiptPrintSocket(), { wrapper });

    expect(sockets.at(-1).protocols).toEqual(['kampa-jwt', 'access-1']);
    expect(sockets.at(-1).url).not.toContain('access-1');
  });

  it('перестаёт долбиться после пяти неудач и сообщает о недоступности', () => {
    const { result } = renderHook(() => useReceiptPrintSocket(), { wrapper });

    // Каждая неудача откладывает следующую попытку всё дальше
    for (let attempt = 0; attempt < 5; attempt += 1) {
      act(() => sockets.at(-1).fail());
      act(() => vi.advanceTimersByTime(60000));
    }

    expect(sockets).toHaveLength(5);
    expect(result.current.status).toBe('unavailable');

    // Дальше время идёт, а новых сокетов не появляется
    act(() => vi.advanceTimersByTime(10 * 60000));
    expect(sockets).toHaveLength(5);
  });

  it('пауза между попытками растёт, а не остаётся фиксированной', () => {
    renderHook(() => useReceiptPrintSocket(), { wrapper });

    act(() => sockets.at(-1).fail());
    act(() => vi.advanceTimersByTime(4999));
    expect(sockets).toHaveLength(1); // первая пауза 5 с

    act(() => vi.advanceTimersByTime(1));
    expect(sockets).toHaveLength(2);

    act(() => sockets.at(-1).fail());
    act(() => vi.advanceTimersByTime(9999));
    expect(sockets).toHaveLength(2); // вторая пауза уже 10 с

    act(() => vi.advanceTimersByTime(1));
    expect(sockets).toHaveLength(3);
  });

  it('успешное подключение обнуляет счётчик неудач', () => {
    const { result } = renderHook(() => useReceiptPrintSocket(), { wrapper });

    act(() => sockets.at(-1).fail());
    act(() => vi.advanceTimersByTime(5000));
    act(() => sockets.at(-1).open());

    expect(result.current.status).toBe('connected');

    // После разрыва снова доступны все попытки, а не остаток от прошлых
    act(() => sockets.at(-1).fail());
    act(() => vi.advanceTimersByTime(5000));
    expect(result.current.status).toBe('connecting');
  });

  it('ручной reconnect оживляет хук после отказа', () => {
    const { result } = renderHook(() => useReceiptPrintSocket(), { wrapper });

    for (let attempt = 0; attempt < 5; attempt += 1) {
      act(() => sockets.at(-1).fail());
      act(() => vi.advanceTimersByTime(60000));
    }
    expect(result.current.status).toBe('unavailable');

    act(() => result.current.reconnect());
    expect(sockets).toHaveLength(6);
    expect(result.current.status).toBe('connecting');
  });
});
