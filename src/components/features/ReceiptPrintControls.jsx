import { Printer } from 'lucide-react';
import { Button } from '@/components/ui';
import styles from './ReceiptPrintControls.module.scss';

/** Проверка принтера и повтор печати последнего чека. Печать чека после оплаты всегда включена. */
const ReceiptPrintControls = ({ lastReceiptText, onReprint, onTest }) => (
  <div className={styles.controls}>
    <Button
      variant="outline"
      size="sm"
      onClick={onTest}
      title="Напечатать тестовый чек, чтобы проверить принтер"
    >
      Тест
    </Button>
    <Button
      variant="outline"
      size="sm"
      onClick={onReprint}
      disabled={!lastReceiptText}
      title="Напечатать последний чек ещё раз"
    >
      <Printer size={14} />
      Повторить
    </Button>
  </div>
);

export default ReceiptPrintControls;
