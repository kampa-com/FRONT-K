import { Modal } from 'antd';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui';
import styles from './ReceiptPrintModal.module.scss';

export const ReceiptPrintModal = ({ open, receiptData, onClose, onPrint }) => {
  if (!receiptData) return null;

  const receiptText = receiptData.receipt_text || '';

  const handlePrint = () => {
    if (onPrint) {
      onPrint(receiptData);
    } else {
      window.print();
    }
  };

  return (
    <Modal
      open={open}
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Printer size={20} />
          <span>Кассовый чек ({receiptData?.sale_data?.number || 'Печать'})</span>
        </div>
      }
      onCancel={onClose}
      footer={
        <div className={styles.actions}>
          <Button variant="secondary" onClick={onClose}>
            Закрыть
          </Button>
          <Button variant="primary" onClick={handlePrint}>
            <Printer size={16} style={{ marginRight: '6px' }} />
            Печать
          </Button>
        </div>
      }
      width={440}
      centered
    >
      <div className={styles.receiptContainer}>
        <pre className={styles.receiptPaper}>{receiptText}</pre>
      </div>
    </Modal>
  );
};

export default ReceiptPrintModal;
