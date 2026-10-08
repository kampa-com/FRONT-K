import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { sendToPrintAgent } from '@/utils/receiptPrintAgent';
import styles from './ReceiptPrinter.module.scss';

/**
 * Печать кассового чека.
 *
 * 1. Основной путь — агент печати на кассовом компьютере: чек уходит на принтер напрямую
 *    и печатается ровно по длине (см. receiptPrintAgent.js).
 * 2. Запасной путь — печать средствами браузера: если агент не запущен, чек всё равно
 *    выводится (в скрытый блок, видимый только при печати) и вызывается window.print().
 *
 * printReceipt возвращает 'agent' | 'browser' | 'none' — по нему касса сообщает кассиру, как
 * ушёл чек.
 */
export const useReceiptPrinter = () => {
  const [job, setJob] = useState(null);

  const printReceipt = useCallback(async (text) => {
    if (!text || !String(text).trim()) return 'none';
    const value = String(text);

    const result = await sendToPrintAgent(value);
    if (result.ok) return 'agent';

    setJob({ text: value, id: Date.now() });
    return 'browser';
  }, []);

  useEffect(() => {
    if (!job) return undefined;

    const clear = () => setJob(null);
    window.addEventListener('afterprint', clear);
    // Даём React дорисовать блок чека до вызова печати.
    const timer = setTimeout(() => window.print(), 50);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('afterprint', clear);
    };
  }, [job]);

  const printer = job
    ? createPortal(
        <div className={styles.root} data-testid="receipt-print-root">
          <pre className={styles.paper}>{job.text}</pre>
        </div>,
        document.body
      )
    : null;

  return { printReceipt, printer };
};

export default useReceiptPrinter;
