import { useState } from 'react';
import { Modal, Radio, message } from 'antd';
import { ArrowDownCircle, ArrowUpCircle } from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { useCreateCashOperationMutation } from '@/api/financeApi';
import styles from './CashOperationModal.module.scss';

const CashOperationModal = ({ open, onClose, shift }) => {
  const [operationType, setOperationType] = useState('deposit');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  const [createOperation, { isLoading }] = useCreateCashOperationMutation();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!amount || parseFloat(amount) <= 0) {
      message.error('Укажите корректную сумму операции');
      return;
    }

    try {
      await createOperation({
        shift: shift.id,
        cashbox: shift.cashbox,
        operation_type: operationType,
        amount: parseFloat(amount),
        note: note.trim(),
      }).unwrap();

      message.success(
        operationType === 'deposit'
          ? 'Внесение наличных успешно зарегистрировано'
          : 'Выемка наличных успешно зарегистрирована'
      );
      // Reset form and close
      setAmount('');
      setNote('');
      onClose();
    } catch (err) {
      message.error(err?.data?.detail || 'Не удалось выполнить операцию');
    }
  };

  return (
    <Modal
      title={operationType === 'deposit' ? 'Внесение наличных' : 'Выемка / Инкассация наличных'}
      open={open}
      onCancel={onClose}
      footer={null}
      destroyOnHidden
    >
      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.typeSelector}>
          <Radio.Group
            value={operationType}
            onChange={(e) => setOperationType(e.target.value)}
            buttonStyle="solid"
            className={styles.radioGroup}
          >
            <Radio.Button value="deposit" className={styles.radioButton}>
              <ArrowDownCircle size={14} className={styles.icon} /> Внесение
            </Radio.Button>
            <Radio.Button value="withdrawal" className={styles.radioButton}>
              <ArrowUpCircle size={14} className={styles.icon} /> Выемка
            </Radio.Button>
          </Radio.Group>
        </div>

        <Input
          label="Сумма (KGS)"
          type="number"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          min="0.01"
          step="0.01"
          required
          autoFocus
        />

        <Input
          label="Комментарий / Основание"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={
            operationType === 'deposit'
              ? 'Например: Разменные монеты'
              : 'Например: Инкассация в сейф'
          }
          required
        />

        <div className={styles.actions}>
          <Button type="button" variant="secondary" onClick={onClose} disabled={isLoading}>
            Отмена
          </Button>
          <Button type="submit" variant="primary" loading={isLoading}>
            Подтвердить
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default CashOperationModal;
