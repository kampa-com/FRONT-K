import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ReceiptPrintControls from '../ReceiptPrintControls';
import { useReceiptPrinter } from '../ReceiptPrinter';

const RECEIPT = 'КАМПА\n================\nИТОГО: 300.00 сом\n';

const Harness = ({ text = RECEIPT }) => {
  const { printReceipt, printer } = useReceiptPrinter();
  return (
    <>
      <button type="button" onClick={() => printReceipt(text)}>
        печать
      </button>
      {printer}
    </>
  );
};

describe('useReceiptPrinter', () => {
  let printSpy;

  beforeEach(() => {
    localStorage.clear();
    printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
  });

  afterEach(() => printSpy.mockRestore());

  it('рисует чек в блоке для печати и вызывает window.print', async () => {
    render(<Harness />);

    fireEvent.click(screen.getByText('печать'));

    const root = await screen.findByTestId('receipt-print-root');
    expect(root.querySelector('pre').textContent).toBe(RECEIPT);
    expect(root.dataset.paper).toBe('58');
    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
  });

  it('размер страницы задан явно: ширина ленты × высота чека, без полей', async () => {
    render(<Harness />);

    fireEvent.click(screen.getByText('печать'));

    const style = await screen.findByTestId('receipt-page-style');
    const match = /@page\s*{\s*size:\s*(\d+)mm\s+(\d+)mm;\s*margin:\s*0;\s*}/.exec(style.textContent);
    expect(match).not.toBeNull();
    expect(Number(match[1])).toBe(58);
    expect(Number(match[2])).toBeGreaterThanOrEqual(40);
    expect(Number(match[2])).toBeLessThan(200);
  });

  it('лента 80 мм: страница шириной 80 мм', async () => {
    localStorage.setItem('kampa-receipt-printer', JSON.stringify({ auto: true, paper: '80' }));
    render(<Harness />);

    fireEvent.click(screen.getByText('печать'));

    expect((await screen.findByTestId('receipt-page-style')).textContent).toContain('size: 80mm');
  });

  it('длинный чек получает более высокую страницу', async () => {
    const long = Array.from({ length: 80 }, (_, i) => `позиция ${i}`).join('\n');
    const heightOf = (text) => {
      const { unmount } = render(<Harness text={text} />);
      fireEvent.click(screen.getByText('печать'));
      const content = screen.getByTestId('receipt-page-style').textContent;
      unmount();
      return Number(/size:\s*58mm\s+(\d+)mm/.exec(content)[1]);
    };

    expect(heightOf(long)).toBeGreaterThan(heightOf(RECEIPT));
  });

  it('блок чека вынесен в body — вне приложения, которое скрывается при печати', async () => {
    render(<Harness />);

    fireEvent.click(screen.getByText('печать'));

    const root = await screen.findByTestId('receipt-print-root');
    expect(root.parentElement).toBe(document.body);
  });

  it('после печати блок чека убирается', async () => {
    render(<Harness />);
    fireEvent.click(screen.getByText('печать'));
    await screen.findByTestId('receipt-print-root');

    act(() => {
      window.dispatchEvent(new Event('afterprint'));
    });

    await waitFor(() => expect(screen.queryByTestId('receipt-print-root')).not.toBeInTheDocument());
  });

  it('лента 80 мм из настроек попадает в атрибут блока', async () => {
    localStorage.setItem('kampa-receipt-printer', JSON.stringify({ auto: true, paper: '80' }));
    render(<Harness />);

    fireEvent.click(screen.getByText('печать'));

    expect((await screen.findByTestId('receipt-print-root')).dataset.paper).toBe('80');
  });

  it('пустой текст не печатается', async () => {
    for (const empty of ['', '   ', null]) {
      const { unmount } = render(<Harness text={empty} />);
      fireEvent.click(screen.getByText('печать'));
      await new Promise((resolve) => setTimeout(resolve, 80));
      expect(screen.queryByTestId('receipt-print-root')).not.toBeInTheDocument();
      unmount();
    }
    expect(printSpy).not.toHaveBeenCalled();
  });

  it('повторная печать выводит новый чек и снова вызывает печать', async () => {
    render(<Harness />);

    fireEvent.click(screen.getByText('печать'));
    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
    act(() => {
      window.dispatchEvent(new Event('afterprint'));
    });
    await new Promise((resolve) => setTimeout(resolve, 5));
    fireEvent.click(screen.getByText('печать'));

    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(2));
  });
});

describe('ReceiptPrintControls', () => {
  beforeEach(() => localStorage.clear());

  it('переключатель и лента сохраняются в настройках', () => {
    const onChange = vi.fn();
    render(<ReceiptPrintControls lastReceiptText="" onReprint={() => {}} onChange={onChange} />);

    fireEvent.click(screen.getByRole('switch', { name: 'Печатать чек автоматически' }));

    expect(JSON.parse(localStorage.getItem('kampa-receipt-printer'))).toEqual({ auto: false, paper: '58' });
    expect(onChange).toHaveBeenCalledWith({ auto: false, paper: '58' });
  });

  it('при сохранённых настройках показывает их', () => {
    localStorage.setItem('kampa-receipt-printer', JSON.stringify({ auto: false, paper: '80' }));

    render(<ReceiptPrintControls lastReceiptText="" onReprint={() => {}} />);

    expect(screen.getByRole('switch', { name: 'Печатать чек автоматически' })).not.toBeChecked();
    expect(screen.getByText('80 мм')).toBeInTheDocument();
  });

  it('«Повторить» неактивна, пока чека нет, и печатает последний', () => {
    const onReprint = vi.fn();
    const { rerender } = render(<ReceiptPrintControls lastReceiptText="" onReprint={onReprint} />);

    expect(screen.getByRole('button', { name: /Повторить/ })).toBeDisabled();

    rerender(<ReceiptPrintControls lastReceiptText={RECEIPT} onReprint={onReprint} />);
    fireEvent.click(screen.getByRole('button', { name: /Повторить/ }));

    expect(onReprint).toHaveBeenCalledTimes(1);
  });
});
