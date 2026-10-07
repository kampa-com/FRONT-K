import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { selectAccessToken } from '@store/slices/authSlice';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

// Читаемая причина вместо «QR недоступен (400)»: кассир по коду ответа
// не поймёт, что администратору нужно загрузить фото QR в настройках.
const getErrorText = (status) => {
  if (status === 400) return 'QR-код не настроен — загрузите фото QR в настройках компании';
  if (status === 403) return 'Нет доступа к QR-коду этой компании';
  if (status === 404) return 'Файл QR-кода не найден — загрузите фото заново';
  return `QR недоступен (${status})`;
};

/**
 * Платёжный QR компании.
 *
 * Показывает фото QR, загруженное в настройках компании; если фото не
 * загружено, бэкенд отдаёт QR, сгенерированный по номеру MBank.
 *
 * Картинку нельзя тянуть простым <img src>: браузер не приложит к такому
 * запросу заголовок Authorization, поэтому эндпоинт пришлось бы держать
 * открытым — а он отдаёт платёжные реквизиты (номер MBank). Грузим PNG
 * обычным fetch с токеном и показываем через blob-URL.
 */
const MbankQr = ({ companyId, amount }) => {
  const accessToken = useSelector(selectAccessToken);
  const [state, setState] = useState({ status: 'loading', url: null, error: null });
  // blob-URL показанной картинки: гасим его только после того, как загрузилась
  // следующая, иначе <img> на миг остаётся с уже отозванной ссылкой.
  const shownUrlRef = useRef(null);

  useEffect(() => {
    if (!companyId) {
      setState({ status: 'idle', url: null, error: null });
      return undefined;
    }

    let cancelled = false;

    const showUrl = (nextUrl) => {
      if (shownUrlRef.current && shownUrlRef.current !== nextUrl) {
        URL.revokeObjectURL(shownUrlRef.current);
      }
      shownUrlRef.current = nextUrl;
    };

    const load = async () => {
      // Сумма меняется на каждой позиции чека. Если QR уже показан, не
      // сбрасываем его в «Готовим QR-код…» — иначе картинка мигает весь чек.
      setState((prev) => (prev.status === 'ready' ? prev : { status: 'loading', url: null, error: null }));

      try {
        // Пустой чек давал amount=0.00, а бэкенд отклоняет неположительную
        // сумму — QR падал с 400 ещё до того, как кассир пробил первый товар.
        // На загруженное фото сумма не наносится в принципе.
        const hasAmount = Number(amount) > 0;
        const query = hasAmount ? `?amount=${encodeURIComponent(amount)}` : '';
        const response = await fetch(`${API_BASE}/companies/${companyId}/mbank-qr/${query}`, {
          headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
        });

        if (!response.ok) {
          throw new Error(getErrorText(response.status));
        }

        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);

        if (cancelled) {
          URL.revokeObjectURL(objectUrl);
          return;
        }

        showUrl(objectUrl);
        setState({ status: 'ready', url: objectUrl, error: null });
      } catch (error) {
        if (cancelled) return;
        showUrl(null);
        setState({ status: 'error', url: null, error: error.message });
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [companyId, amount, accessToken]);

  // Без revoke каждый пересчёт суммы оставлял blob в памяти вкладки.
  useEffect(
    () => () => {
      if (shownUrlRef.current) URL.revokeObjectURL(shownUrlRef.current);
    },
    []
  );

  if (!companyId) return <span>Загрузка компании...</span>;
  if (state.status === 'error') return <span role="alert">{state.error}</span>;
  if (state.status !== 'ready') return <span>Готовим QR-код...</span>;

  return <img src={state.url} alt="QR-код для оплаты через MBank" />;
};

export default MbankQr;
