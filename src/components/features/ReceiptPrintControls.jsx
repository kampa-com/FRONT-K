import { useState } from 'react';
import { Select, Switch } from 'antd';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui';
import {
  PAPER_SIZES,
  loadPrintSettings,
  savePrintSettings,
} from '@/utils/receiptPrintSettings';
import styles from './ReceiptPrintControls.module.scss';

/** Настройки печати чека на кассе и повтор печати последнего чека. */
const ReceiptPrintControls = ({ lastReceiptText, onReprint, onChange }) => {
  const [settings, setSettings] = useState(loadPrintSettings);

  const update = (patch) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    savePrintSettings(next);
    onChange?.(next);
  };

  return (
    <div className={styles.controls}>
      <label className={styles.auto}>
        <Switch
          size="small"
          checked={settings.auto}
          onChange={(auto) => update({ auto })}
          aria-label="Печатать чек автоматически"
        />
        <span>Печать чека</span>
      </label>
      <Select
        size="small"
        value={settings.paper}
        onChange={(paper) => update({ paper })}
        aria-label="Ширина ленты"
        className={styles.paper}
        options={Object.entries(PAPER_SIZES).map(([value, { label }]) => ({ value, label }))}
      />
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
};

export default ReceiptPrintControls;
