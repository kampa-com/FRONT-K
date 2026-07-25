import { useEffect, useRef, useState, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { selectAccessToken } from '@/store/slices/authSlice';

/**
 * Преобразует HTTP/HTTPS базовый URL в WS/WSS URL для эндпоинта печати чеков.
 */
export const getWebSocketPrintUrl = (token) => {
  if (!token) return null;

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
  return `${cleanBase}/ws/print/?token=${encodeURIComponent(token)}`;
};

/**
 * Хук для подключения к серверу печати чеков по WebSocket.
 * Принимает опциональный каллбэк onReceiptReceived(data).
 */
export const useReceiptPrintSocket = (onReceiptReceived) => {
  const token = useSelector(selectAccessToken);
  const [status, setStatus] = useState('disconnected'); // 'connecting' | 'connected' | 'disconnected'
  const [connectionInfo, setConnectionInfo] = useState(null);
  const [lastReceipt, setLastReceipt] = useState(null);

  const socketRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const onReceiptRef = useRef(onReceiptReceived);

  useEffect(() => {
    onReceiptRef.current = onReceiptReceived;
  }, [onReceiptReceived]);

  const connect = useCallback(() => {
    if (!token) {
      setStatus('disconnected');
      return;
    }

    const wsUrl = getWebSocketPrintUrl(token);
    if (!wsUrl) return;

    if (socketRef.current && (socketRef.current.readyState === WebSocket.OPEN || socketRef.current.readyState === WebSocket.CONNECTING)) {
      return;
    }

    setStatus('connecting');

    try {
      const ws = new WebSocket(wsUrl);
      socketRef.current = ws;

      ws.onopen = () => {
        setStatus('connected');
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

      ws.onerror = (error) => {
        console.warn('Ошибка WebSocket соединения печати чеков:', error);
      };

      ws.onclose = (event) => {
        setStatus('disconnected');
        socketRef.current = null;

        // Автоматический реконнект через 5 секунд при нештатном закрытии
        if (!event.wasClean && token) {
          reconnectTimerRef.current = setTimeout(() => {
            connect();
          }, 5000);
        }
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

  return {
    status,
    connectionInfo,
    lastReceipt,
    clearLastReceipt,
    reconnect: connect,
  };
};

export default useReceiptPrintSocket;
