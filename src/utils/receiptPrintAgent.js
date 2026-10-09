// Связь с «агентом печати» — маленькой программой на кассовом компьютере.
//
// Браузерная печать идёт через драйвер Windows как через обычный лист бумаги, и термопринтер
// протягивает ленту по длине страницы драйвера (метры пустой бумаги). Агент отправляет чек на
// принтер напрямую командами ESC/POS (а этикетку — на принтер этикеток командами TSPL):
// печатается ровно то, что нужно, и бумага сразу отрезается, как в магазинах.
const AGENT_URL = (import.meta.env.VITE_PRINT_AGENT_URL || 'http://127.0.0.1:9101').replace(/\/$/, '');
const TIMEOUT_MS = 4000;
// Печать большой партии этикеток занимает заметно дольше обычного чека.
const LABEL_TIMEOUT_MS = 30000;

/**
 * Отправляет JSON агенту. Всегда возвращает результат, а не бросает исключение:
 * { ok: true, data } или { ok: false, reason: 'unreachable' | 'agent-error', detail?, status? }.
 */
export const postToPrintAgent = async (path, body, timeoutMs = TIMEOUT_MS) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${AGENT_URL}${path}`, {
      method: 'POST',
      // Нестандартный заголовок заставляет браузер сделать предварительный запрос (CORS):
      // так агент может отказать чужим сайтам, которые попытались бы печатать на вашем принтере.
      headers: { 'Content-Type': 'application/json', 'X-Kampa-Print': '1' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    let data = null;
    try {
      data = await response.json();
    } catch {
      // Ответ без тела — нечего разбирать.
    }

    if (!response.ok) {
      return { ok: false, reason: 'agent-error', detail: data?.error || '', status: response.status };
    }

    return { ok: true, data };
  } catch {
    return { ok: false, reason: 'unreachable' };
  } finally {
    clearTimeout(timer);
  }
};

/** Печать чека: { text } -> { ok: true } или { ok: false, reason, detail? }. */
export const sendToPrintAgent = async (text) => {
  const result = await postToPrintAgent('/print', { text });

  return result.ok ? { ok: true } : result;
};

/** Печать этикеток: { name, price, barcode, copies } на принтере этикеток. */
export const sendLabelToPrintAgent = (label) =>
  postToPrintAgent('/label', label, LABEL_TIMEOUT_MS);

export const PRINT_AGENT_URL = AGENT_URL;
