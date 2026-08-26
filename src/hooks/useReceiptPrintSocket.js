import { useEffect, useRef, useState, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { selectAccessToken } from '@/store/slices/authSlice';

// Токен передаём подпротоколом, а не в query-строке: URL WebSocket оседает в
// логах прокси и в истории соединений, а своего заголовка Authorization у
// браузерного WebSocket нет. Бэкенд читает пару из Sec-WebSocket-Protocol
// (sales/auth_middleware.py) и обязан выбрать этот подпротокол в ответе.
export const JWT_SUBPROTOCOL = 'kampa-jwt';

export const getPrintSocketProtocols = (token) => (token ? [JWT_SUBPROTOCOL, token] : null);

/**
 * Преобразует HTTP/HTTPS базовый URL в WS/WSS URL для эндпоинта печати чеков.
 */
export const getWebSocketPrintUrl = () => {
  let base = import.meta.env.VITE_WS_BASE_URL;

  if (!base) {
    const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:8000');
    try {
      const urlObj = new URL(apiBaseUrl);
      const protocol = urlObj.protocol === 'https:' ? 'wss:' : 'ws:';
      base = `${protocol}//${urlObj.host}`;
    } catch {
      const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
      const host = typeof window !== 'undefined' ? window.location.host : 'localhost:8000';
      base = `${isHttps ? 'wss:' : 'ws:'}//${host}`;
    }
  }

  // Чистим возможный концевой слэш в базовом URL
  const cleanBase = base.replace(/\/+$/, '');
  return `${cleanBase}/ws/print/`;
};

/**
 * Хук для подключения к серверу печати чеков по WebSocket.
 * Принимает опциональный каллбэк onReceiptReceived(data).
 */
// Пока бэкенд не поднял /ws/print/, соединение выключено флагом: неудачное
// рукопожатие браузер логирует красным сам, из JS это не подавить. Включается
// через VITE_PRINT_SOCKET=on в .env, когда эндпоинт появится.
const isPrintSocketEnabled = () =>
  String(import.meta.env.VITE_PRINT_SOCKET || '').toLowerCase() === 'on';

// Сколько раз пробуем достучаться, прежде чем признать сервис печати недоступным.
// Без этого при выключенном ws-эндпоинте (404) хук стучался каждые 5 секунд вечно
// и заваливал консоль ошибками.
const MAX_ATTEMPTS = 5;
const BASE_RECONNECT_DELAY = 5000;
const MAX_RECONNECT_DELAY = 60000;

export const useReceiptPrintSocket = (onReceiptReceived) => {
  const token = useSelector(selectAccessToken);
  // 'connecting' | 'connected' | 'disconnected' | 'unavailable'
  const [status, setStatus] = useState('disconnected');
  const [connectionInfo, setConnectionInfo] = useState(null);
  const [lastReceipt, setLastReceipt] = useState(null);

  const socketRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const onReceiptRef = useRef(onReceiptReceived);
  // Считаем неудачи подряд: успешное открытие обнуляет счётчик
  const failedAttemptsRef = useRef(0);
  const gaveUpRef = useRef(false);

  useEffect(() => {
    onReceiptRef.current = onReceiptReceived;
  }, [onReceiptReceived]);

  const connect = useCallback(() => {
    if (!isPrintSocketEnabled()) {
      setStatus('unavailable');
      return;
    }

    if (!token) {
      setStatus('disconnected');
      return;
    }

    // Сдались после серии неудач — новые попытки только по кнопке reconnect
    if (gaveUpRef.current) {
      return;
    }

    const wsUrl = getWebSocketPrintUrl();
    const protocols = getPrintSocketProtocols(token);
    if (!wsUrl || !protocols) return;

    if (socketRef.current && (socketRef.current.readyState === WebSocket.OPEN || socketRef.current.readyState === WebSocket.CONNECTING)) {
      return;
    }

    setStatus('connecting');

    try {
      const ws = new WebSocket(wsUrl, protocols);
      socketRef.current = ws;

      ws.onopen = () => {
        setStatus('connected');
        failedAttemptsRef.current = 0;
        if (reconnectTimerRef.current) {
          clearTimeout(reconnectTimerRef.current);
          reconnectTimerRef.current = null;
        }
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          if (data.type === 'connection_established') {
            setConnectionInfo(data);
          } else if (data.type === 'print_receipt') {
            setLastReceipt(data);
            if (onReceiptRef.current) {
              onReceiptRef.current(data);
            }
          }
        } catch (err) {
          console.error('Ошибка разбора сообщения WebSocket печати:', err);
        }
      };

      // Само по себе событие ошибки ничего не сообщает (браузер прячет детали),
      // а лог на каждую попытку только засоряет консоль — разбираемся в onclose.
      ws.onerror = () => {};

      ws.onclose = (event) => {
        socketRef.current = null;

        if (event.wasClean || !token) {
          setStatus('disconnected');
          return;
        }

        failedAttemptsRef.current += 1;

        if (failedAttemptsRef.current >= MAX_ATTEMPTS) {
          gaveUpRef.current = true;
          setStatus('unavailable');
          console.warn(
            `Сервис печати чеков недоступен (${MAX_ATTEMPTS} неудачных попыток). ` +
              'Автоподключение остановлено — печать доступна из карточки продажи.'
          );
          return;
        }

        setStatus('disconnected');

        // Растущая пауза: 5с, 10с, 20с… не дольше минуты
        const delay = Math.min(
          BASE_RECONNECT_DELAY * 2 ** (failedAttemptsRef.current - 1),
          MAX_RECONNECT_DELAY
        );
        reconnectTimerRef.current = setTimeout(connect, delay);
      };
    } catch (err) {
      console.error('Не удалось открыть WebSocket соединение:', err);
      setStatus('disconnected');
    }
  }, [token]);

  useEffect(() => {
    connect();

    return () => {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      if (socketRef.current) {
        socketRef.current.close();
        socketRef.current = null;
      }
    };
  }, [connect]);

  const clearLastReceipt = useCallback(() => {
    setLastReceipt(null);
  }, []);

  // Ручное переподключение сбрасывает счётчик — иначе кнопка не работала бы
  // после того, как хук признал сервис недоступным.
  const reconnect = useCallback(() => {
    failedAttemptsRef.current = 0;
    gaveUpRef.current = false;
    connect();
  }, [connect]);

  return {
    status,
    connectionInfo,
    lastReceipt,
    clearLastReceipt,
    reconnect,
  };
};

export default useReceiptPrintSocket;
