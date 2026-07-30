import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Select, Spin, message } from 'antd';
import { KeyRound, Coins } from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { useGetCashboxesQuery, useOpenShiftMutation } from '@/api/financeApi';
import styles from './OpenShiftOverlay.module.scss';

const OpenShiftOverlay = ({ onOpenSuccess }) => {
  const { data: cashboxesData, isLoading: isLoadingCashboxes } = useGetCashboxesQuery({
    type: 'cash',
    is_active: true,
  });

  const cashboxes = cashboxesData?.results || [];

  const [cashboxId, setCashboxId] = useState(null);
  const [openingAmount, setOpeningAmount] = useState('0');
  const [openingNote, setOpeningNote] = useState('');
  const [openShift, { isLoading: isOpening }] = useOpenShiftMutation();

  const handleOpen = async (e) => {
    e.preventDefault();
    if (!cashboxId) {
      message.error('Пожалуйста, выберите кассу');
      return;
    }

    try {
      const selectedCashbox = cashboxes.find((c) => c.id === cashboxId);
      const res = await openShift({
        cashbox: cashboxId,
        opening_amount: parseFloat(openingAmount || 0),
        opening_note: openingNote.trim(),
      }).unwrap();

      message.success(`Кассовая смена открыта на кассе «${selectedCashbox.name}»!`);
      if (onOpenSuccess) {
        onOpenSuccess(res);
      }
    } catch (err) {
      message.error(err?.data?.detail || 'Не удалось открыть кассовую смену');
    }
  };

  if (isLoadingCashboxes) {
    return (
      <div className={styles.loadingContainer}>
        <Spin size="large">
          <div style={{ padding: 24 }}>Загрузка касс...</div>
        </Spin>
      </div>
    );
  }

  return (
    <div className={styles.overlay}>
      <div className={styles.card}>
        <div className={styles.iconWrapper}>
          <KeyRound size={32} className={styles.icon} />
        </div>
        <h2 className={styles.title}>Кассовая смена закрыта</h2>
        <p className={styles.description}>
          Для начала работы и совершения розничных продаж необходимо открыть кассовую смену.
        </p>

        {cashboxes.length === 0 ? (
          <div className={styles.noCashboxes}>
            <p className={styles.warningText}>В системе нет активных касс для наличных расчетов.</p>
            <Link to="/finance/cashboxes">
              <Button type="button" variant="primary" className={styles.submitBtn}>
                Создать кассу
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleOpen} className={styles.form}>
            <div className={styles.field}>
              <label className={styles.label}>Выберите кассу</label>
              <Select
                className={styles.select}
                placeholder="Выберите кассу..."
                value={cashboxId}
                onChange={setCashboxId}
                options={cashboxes.map((c) => ({
                  value: c.id,
                  label: `${c.name} (${Number(c.balance).toFixed(2)} KGS)`,
                }))}
              />
            </div>

            <Input
              label="Начальная сумма (разменный фонд)"
              type="number"
              value={openingAmount}
              onChange={(e) => setOpeningAmount(e.target.value)}
              min="0"
              step="0.01"
              prefix={<Coins size={16} />}
            />

            <Input
              label="Комментарий к открытию"
              value={openingNote}
              onChange={(e) => setOpeningNote(e.target.value)}
              placeholder="Например, состояние оборудования..."
            />

            <Button
              type="submit"
              variant="primary"
              loading={isOpening}
              className={styles.submitBtn}
            >
              Открыть смену
            </Button>

            <div className={styles.manageLinkWrapper}>
              <Link to="/finance/cashboxes" className={styles.manageLink}>
                Перейти к управлению кассами
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default OpenShiftOverlay;
