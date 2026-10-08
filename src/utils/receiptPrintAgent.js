// Печать чека через «агент печати» — маленькую программу на кассовом компьютере.
//
// Браузерная печать идёт через драйвер Windows как через обычный лист бумаги, и термопринтер
// протягивает ленту по длине страницы драйвера (метры пустой бумаги). Агент отправляет чек на
// принтер напрямую командами ESC/POS: печатается ровно чек и сразу отрезается, как в магазинах.
const AGENT_URL = (import.meta.env.VITE_PRINT_AGENT_URL || 'http://127.0.0.1:9101').replace(/\/$/, '');
const TIMEOUT_MS = 4000;

/**
 * Отправляет текст чека агенту. Всегда возвращает результат, а не бросает исключение:
 * { ok: true } или { ok: false, reason: 'unreachable' | 'agent-error', detail? }.
 */
export const sendToPrintAgent = async (text) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${AGENT_URL}/print`, {
      method: 'POST',
      // Нестандартный заголовок заставляет браузер сделать предварительный запрос (CORS):
      // так агент может отказать чужим сайтам, которые попытались бы печатать на вашем принтере.
      headers: { 'Content-Type': 'application/json', 'X-Kampa-Print': '1' },
      body: JSON.stringify({ text }),
      signal: controller.signal,
    });

    if (!response.ok) {
      let detail = '';
      try {
        detail = (await response.json())?.error || '';
      } catch {
        // Ответ без тела — причина неизвестна.
      }
      return { ok: false, reason: 'agent-error', detail };
    }

    return { ok: true };
  } catch {
    return { ok: false, reason: 'unreachable' };
  } finally {
    clearTimeout(timer);
  }
};

export const PRINT_AGENT_URL = AGENT_URL;
