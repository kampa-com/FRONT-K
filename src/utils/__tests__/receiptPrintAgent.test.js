import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendToPrintAgent } from '../receiptPrintAgent';
import { jsonOk, mockFetch } from '@/test/apiHarness';

describe('sendToPrintAgent', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('отправляет текст агенту с защитным заголовком и считает ответ 200 успехом', async () => {
    const { calls } = mockFetch(async () => jsonOk({ ok: true, bytes: 37 }));

    const result = await sendToPrintAgent('КАМПА\nИТОГО: 300.00 сом\n');

    expect(result).toEqual({ ok: true });
    expect(calls).toHaveLength(1);
    expect(calls[0].method).toBe('POST');
    expect(calls[0].url.origin).toBe('http://127.0.0.1:9101');
    expect(calls[0].pathname).toBe('/print');
    expect(calls[0].headers['x-kampa-print']).toBe('1');
    expect(calls[0].body).toEqual({ text: 'КАМПА\nИТОГО: 300.00 сом\n' });
  });

  it('агент не запущен (сеть недоступна): не бросает, а возвращает unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }));

    await expect(sendToPrintAgent('чек')).resolves.toEqual({ ok: false, reason: 'unreachable' });
  });

  it('агент ответил ошибкой: возвращает причину из ответа', async () => {
    mockFetch(async () => jsonOk({ error: 'Не удалось открыть принтер "Xprinter"' }, 500));

    const result = await sendToPrintAgent('чек');

    expect(result).toEqual({
      ok: false,
      reason: 'agent-error',
      detail: 'Не удалось открыть принтер "Xprinter"',
      status: 500,
    });
  });

  it('ответ без тела при ошибке не ломает отправку', async () => {
    mockFetch(async () => new Response(null, { status: 403 }));

    const result = await sendToPrintAgent('чек');

    expect(result).toMatchObject({ ok: false, reason: 'agent-error', detail: '' });
  });

  it('зависший агент не держит кассу: срабатывает таймаут', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn((url, init) => new Promise((resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    })));

    const pending = sendToPrintAgent('чек');
    await vi.advanceTimersByTimeAsync(4100);

    await expect(pending).resolves.toEqual({ ok: false, reason: 'unreachable' });
    vi.useRealTimers();
  });
});
