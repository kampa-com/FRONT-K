import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ReceiptPrintControls from '../ReceiptPrintControls';
import { useReceiptPrinter } from '../ReceiptPrinter';
import { jsonOk, mockFetch } from '@/test/apiHarness';

const RECEIPT = 'КАМПА\n================\nИТОГО: 300.00 сом\n';

let lastResult;

const Harness = ({ text = RECEIPT }) => {
  const { printReceipt, printer } = useReceiptPrinter();
  return (
    <>
      <button
        type="button"
        onClick={async () => {
          lastResult = await printReceipt(text);
        }}
      >
        печать
      </button>
      {printer}
    </>
  );
};

describe('useReceiptPrinter', () => {
  let printSpy;

  beforeEach(() => {
    lastResult = undefined;
    printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
  });

  afterEach(() => {
    printSpy.mockRestore();
    vi.unstubAllGlobals();
  });

  describe('агент печати запущен', () => {
    it('чек уходит агенту, окно браузера не печатает', async () => {
      const { calls } = mockFetch(async () => jsonOk({ ok: true }));
      render(<Harness />);

      fireEvent.click(screen.getByText('печать'));

      await waitFor(() => expect(lastResult).toBe('agent'));
      expect(calls).toHaveLength(1);
      expect(calls[0].body).toEqual({ text: RECEIPT });
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(printSpy).not.toHaveBeenCalled();
      expect(screen.queryByTestId('receipt-print-root')).not.toBeInTheDocument();
    });
  });

  describe('агент не запущен — запасная печать через браузер', () => {
    beforeEach(() => {
      vi.stubGlobal('fetch', vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }));
    });

    it('рисует чек в блоке для печати и вызывает window.print', async () => {
      render(<Harness />);

      fireEvent.click(screen.getByText('печать'));

      const root = await screen.findByTestId('receipt-print-root');
      expect(root.querySelector('pre').textContent).toBe(RECEIPT);
      await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
      expect(lastResult).toBe('browser');
    });

    it('блок чека вынесен в body — вне приложения, которое скрывается при печати', async () => {
      render(<Harness />);

      fireEvent.click(screen.getByText('печать'));

      expect((await screen.findByTestId('receipt-print-root')).parentElement).toBe(document.body);
    });

    it('размер страницы не переопределяется: драйвер сам решает (нестандартный часть принтеров отклоняет)', async () => {
      render(<Harness />);

      fireEvent.click(screen.getByText('печать'));

      await screen.findByTestId('receipt-print-root');
      expect(document.querySelector('[data-testid="receipt-page-style"]')).toBeNull();
    });

    it('после печати блок чека убирается', async () => {
      render(<Harness />);
      fireEvent.click(screen.getByText('печать'));
      await screen.findByTestId('receipt-print-root');

      act(() => {
        window.dispatchEvent(new Event('afterprint'));
      });

      await waitFor(() =>
        expect(screen.queryByTestId('receipt-print-root')).not.toBeInTheDocument()
      );
    });

    it('агент ответил ошибкой — тоже запасная печать, чек не теряется', async () => {
      mockFetch(async () => jsonOk({ error: 'принтер не найден' }, 500));
      render(<Harness />);

      fireEvent.click(screen.getByText('печать'));

      await waitFor(() => expect(lastResult).toBe('browser'));
      await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
    });
  });

  it('пустой текст не печатается и агента не трогает', async () => {
    const { calls } = mockFetch(async () => jsonOk({ ok: true }));

    for (const empty of ['', '   ', null]) {
      const { unmount } = render(<Harness text={empty} />);
      fireEvent.click(screen.getByText('печать'));
      await waitFor(() => expect(lastResult).toBe('none'));
      lastResult = undefined;
      unmount();
    }

    expect(calls).toHaveLength(0);
    expect(printSpy).not.toHaveBeenCalled();
  });
});

describe('ReceiptPrintControls', () => {
  it('«Тест» вызывает проверку принтера', () => {
    const onTest = vi.fn();
    render(<ReceiptPrintControls lastReceiptText="" onReprint={() => {}} onTest={onTest} />);

    fireEvent.click(screen.getByRole('button', { name: 'Тест' }));

    expect(onTest).toHaveBeenCalledTimes(1);
  });

  it('«Повторить» неактивна, пока чека нет, и печатает последний', () => {
    const onReprint = vi.fn();
    const { rerender } = render(
      <ReceiptPrintControls lastReceiptText="" onReprint={onReprint} onTest={() => {}} />
    );

    expect(screen.getByRole('button', { name: /Повторить/ })).toBeDisabled();

    rerender(<ReceiptPrintControls lastReceiptText={RECEIPT} onReprint={onReprint} onTest={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Повторить/ }));

    expect(onReprint).toHaveBeenCalledTimes(1);
  });

  it('никаких переключателей и выбора размера: печать после оплаты всегда включена', () => {
    render(<ReceiptPrintControls lastReceiptText={RECEIPT} onReprint={() => {}} onTest={() => {}} />);

    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });
});
