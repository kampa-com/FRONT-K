import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { PAPER_SIZES, loadPrintSettings } from '@/utils/receiptPrintSettings';
import styles from './ReceiptPrinter.module.scss';

/**
 * Печать кассового чека средствами браузера.
 *
 * Текст чека приходит с сервера готовым. Он выводится в скрытый блок, который виден только
 * при печати (в @media print всё остальное на странице скрыто), и вызывается window.print().
 * Если Chrome кассы запущен с флагом --kiosk-printing, чек уходит на принтер по умолчанию
 * без диалога; без флага браузер покажет обычное окно печати.
 */
export const useReceiptPrinter = () => {
  const [job, setJob] = useState(null);

  const printReceipt = useCallback((text) => {
    if (!text || !String(text).trim()) return;
    setJob({ text: String(text), paper: loadPrintSettings().paper, id: Date.now() });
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
        <div
          className={styles.root}
          data-testid="receipt-print-root"
          data-paper={PAPER_SIZES[job.paper] ? job.paper : '58'}
        >
          <pre className={styles.paper}>{job.text}</pre>
        </div>,
        document.body
      )
    : null;

  return { printReceipt, printer };
};

export default useReceiptPrinter;
