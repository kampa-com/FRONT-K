import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { selectAccessToken } from '@store/slices/authSlice';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

/**
 * Платёжный QR компании.
 *
 * Картинку нельзя тянуть простым <img src>: браузер не приложит к такому
 * запросу заголовок Authorization, поэтому эндпоинт пришлось бы держать
 * открытым — а он отдаёт платёжные реквизиты (номер MBank). Грузим PNG
 * обычным fetch с токеном и показываем через blob-URL.
 */
const MbankQr = ({ companyId, amount }) => {
  const accessToken = useSelector(selectAccessToken);
  const [state, setState] = useState({ status: 'loading', url: null, error: null });

  useEffect(() => {
    if (!companyId) {
      setState({ status: 'idle', url: null, error: null });
      return undefined;
    }

    let objectUrl = null;
    let cancelled = false;

    const load = async () => {
      setState({ status: 'loading', url: null, error: null });

      try {
        const query = amount ? `?amount=${encodeURIComponent(amount)}` : '';
        const response = await fetch(`${API_BASE}/companies/${companyId}/mbank-qr/${query}`, {
          headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
        });

        if (!response.ok) {
          throw new Error(`QR недоступен (${response.status})`);
        }

        const blob = await response.blob();

        if (cancelled) return;

        objectUrl = URL.createObjectURL(blob);
        setState({ status: 'ready', url: objectUrl, error: null });
      } catch (error) {
        if (cancelled) return;
        setState({ status: 'error', url: null, error: error.message });
      }
    };

    load();

    return () => {
      cancelled = true;
      // Без revoke каждый пересчёт суммы оставлял blob в памяти вкладки.
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [companyId, amount, accessToken]);

  if (!companyId) return <span>Загрузка компании...</span>;
  if (state.status === 'loading') return <span>Готовим QR-код...</span>;
  if (state.status === 'error') {
    return <span role="alert">Не удалось загрузить QR-код: {state.error}</span>;
  }

  return <img src={state.url} alt="QR-код для оплаты через MBank" />;
};

export default MbankQr;
