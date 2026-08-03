import { useEffect, useState } from 'react';
import { InputNumber, Modal, message } from 'antd';
import { useMarkSalePaidMutation } from '@/api/saleApi';
import { getApiErrorMessage } from './saleWorkflow';

const toNumber = (value) => Number(value || 0);
const formatAmount = (value) => `${toNumber(value).toLocaleString('ru-RU')} KGS`;

const MarkSalePaidModal = ({ sale, onClose, onSuccess }) => {
  const [amount, setAmount] = useState(null);
  const [markSalePaid, { isLoading }] = useMarkSalePaidMutation();
  const totalAmount = toNumber(sale?.total_amount);

  useEffect(() => {
    setAmount(sale ? totalAmount : null);
  }, [sale, totalAmount]);

  const handleSubmit = async () => {
    const numericAmount = toNumber(amount);

    if (numericAmount <= 0) {
      message.error('Введите сумму больше нуля');
      return;
    }

    if (numericAmount > totalAmount) {
      message.error('Сумма оплаты не может быть больше суммы продажи');
      return;
    }

    try {
      const result = await markSalePaid({
        id: sale.id,
        amount: numericAmount.toFixed(2),
      }).unwrap();
      message.success('Продажа завершена');
      onClose();
      onSuccess?.(result);
    } catch (error) {
      console.error('Mark sale paid error:', error);
      message.error(getApiErrorMessage(error, 'Не удалось отметить оплату'));
    }
  };

  return (
    <Modal
      title="Отметить оплату"
      open={Boolean(sale)}
      onCancel={onClose}
      onOk={handleSubmit}
      confirmLoading={isLoading}
      okText="Завершить продажу"
      cancelText="Отмена"
      destroyOnHidden
    >
      <div style={{ display: 'grid', gap: 12 }}>
        <div style={{ color: 'var(--text-muted)' }}>
          Сумма продажи: <strong style={{ color: 'var(--text-primary)' }}>{formatAmount(totalAmount)}</strong>
        </div>
        <label style={{ display: 'grid', gap: 6 }}>
          <span>Сколько денег фактически получил агент</span>
          <InputNumber
            value={amount}
            onChange={setAmount}
            min={0.01}
            max={totalAmount}
            precision={2}
            step={100}
            stringMode
            style={{ width: '100%' }}
            addonAfter="KGS"
            placeholder="Введите сумму"
          />
        </label>
      </div>
    </Modal>
  );
};

export default MarkSalePaidModal;
