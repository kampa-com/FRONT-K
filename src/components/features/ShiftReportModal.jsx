import { useState, useEffect } from 'react';
import { Modal, Spin, Table, Alert, message } from 'antd';
import { Receipt, ArrowDown, ArrowUp, AlertTriangle } from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { useGetXReportQuery, useCloseShiftMutation } from '@/api/financeApi';
import styles from './ShiftReportModal.module.scss';

const ShiftReportModal = ({ open, onClose, shift, type = 'x', onCloseSuccess }) => {
  const { data: report, isLoading, refetch } = useGetXReportQuery(shift?.id, {
    skip: !shift?.id || !open,
  });

  const [closeShift, { isLoading: isClosing }] = useCloseShiftMutation();
  const [actualAmount, setActualAmount] = useState('');
  const [closingNote, setClosingNote] = useState('');
  const [discrepancy, setDiscrepancy] = useState(0);

  useEffect(() => {
    if (open) {
      refetch();
    }
  }, [open, refetch]);

  const expectedAmount = report?.expected_cash_in_drawer || 0;

  useEffect(() => {
    if (actualAmount !== '') {
      const act = parseFloat(actualAmount || 0);
      setDiscrepancy(act - expectedAmount);
    } else {
      setDiscrepancy(0);
    }
  }, [actualAmount, expectedAmount]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (type !== 'z') return;

    if (actualAmount === '') {
      message.error('Укажите фактическую сумму наличности');
      return;
    }

    try {
      const res = await closeShift({
        id: shift.id,
        closing_amount_actual: parseFloat(actualAmount),
        closing_note: closingNote.trim(),
      }).unwrap();

      message.success('Кассовая смена успешно закрыта');
      if (onCloseSuccess) {
        onCloseSuccess(res);
      }
    } catch (err) {
      message.error(err?.data?.detail || 'Не удалось закрыть смену');
    }
  };

  const paymentBreakdownData = report?.sales_by_payment_method
    ? Object.entries(report.sales_by_payment_method).map(([key, val]) => ({
        key,
        method: key === 'cash' ? 'Наличные' :
                key === 'qr_kaspi' ? 'QR Kaspi' :
                key === 'qr_mbank' ? 'QR MBank' :
                key === 'card_visa' ? 'Карта Visa/MC' :
                key === 'elcart' ? 'Элкарт' :
                key === 'bank_transfer' ? 'Перевод' : key,
        amount: Number(val).toFixed(2),
      }))
    : [];

  const columns = [
    { title: 'Способ оплаты', dataIndex: 'method', key: 'method' },
    { title: 'Сумма (KGS)', dataIndex: 'amount', key: 'amount', align: 'right' },
  ];

  return (
    <Modal
      title={type === 'x' ? 'X-Отчет (Промежуточный)' : 'Закрытие смены и Z-Отчет'}
      open={open}
      onCancel={onClose}
      footer={null}
      width={600}
      destroyOnHidden
    >
      {isLoading ? (
        <div className={styles.loading}>
          <Spin size="large">
          <div style={{ padding: 24 }}>Загрузка отчета...</div>
        </Spin>
        </div>
      ) : (
        <div className={styles.container}>
          {/* Общая статистика */}
          <div className={styles.summaryGrid}>
            <div className={styles.summaryCard}>
              <span className={styles.summaryLabel}>Всего чеков</span>
              <strong className={styles.summaryVal}>
                {report?.sales_count ?? report?.total_receipts ?? 0}
              </strong>
            </div>
            <div className={styles.summaryCard}>
              <span className={styles.summaryLabel}>Выручка</span>
              <strong className={styles.summaryVal}>
                {Number(report?.total_revenue || 0).toFixed(2)} KGS
              </strong>
            </div>
            <div className={styles.summaryCard}>
              <span className={styles.summaryLabel}>Средний чек</span>
              <strong className={styles.summaryVal}>
                {Number(report?.average_sale ?? report?.average_receipt ?? 0).toFixed(2)} KGS
              </strong>
            </div>
            {Number(report?.discount_total || 0) > 0 && (
              <div className={styles.summaryCard}>
                <span className={styles.summaryLabel}>
                  Скидки ({report?.discount_receipts || 0} чек.)
                </span>
                <strong className={styles.summaryVal}>
                  {Number(report.discount_total).toFixed(2)} KGS
                </strong>
              </div>
            )}
          </div>

          {/* Разрез по платежам */}
          <div className={styles.section}>
            <h4 className={styles.sectionTitle}>
              <Receipt size={16} /> Продажи по типам оплаты
            </h4>
            <Table
              dataSource={paymentBreakdownData}
              columns={columns}
              pagination={false}
              size="small"
              scroll={{ x: "max-content" }}
              bordered
            />
          </div>

          {/* Движение наличных */}
          <div className={styles.section}>
            <h4 className={styles.sectionTitle}>Движение наличных</h4>
            <div className={styles.cashFlow}>
              <div className={styles.flowRow}>
                <span>Разменный фонд (начало смены):</span>
                <span>{Number(report?.opening_amount || 0).toFixed(2)} KGS</span>
              </div>
              <div className={styles.flowRow}>
                <span className={styles.depositLabel}>
                  <ArrowDown size={14} /> Внесения:
                </span>
                <span>+{Number(report?.total_deposits || 0).toFixed(2)} KGS</span>
              </div>
              <div className={styles.flowRow}>
                <span className={styles.withdrawalLabel}>
                  <ArrowUp size={14} /> Выемки / Инкассации:
                </span>
                <span>-{Number(report?.total_withdrawals || 0).toFixed(2)} KGS</span>
              </div>
              <div className={`${styles.flowRow} ${styles.totalCashRow}`}>
                <span>Ожидаемо наличных в кассе:</span>
                <strong>{Number(expectedAmount).toFixed(2)} KGS</strong>
              </div>
            </div>
          </div>

          {/* Форма закрытия смены (только для Z-отчета) */}
          {type === 'z' && (
            <form onSubmit={handleSubmit} className={styles.closeForm}>
              <Input
                label="Фактическая сумма наличных в ящике (KGS)"
                type="number"
                value={actualAmount}
                onChange={(e) => setActualAmount(e.target.value)}
                min="0"
                step="0.01"
                required
                placeholder="Пересчитайте наличные и введите сумму"
              />

              {actualAmount !== '' && (
                <div className={styles.discrepancyBox}>
                  {discrepancy === 0 ? (
                    <Alert message="Сумма совпадает, расхождений нет." type="success" showIcon />
                  ) : discrepancy > 0 ? (
                    <Alert
                      message={`Излишек: +${discrepancy.toFixed(2)} KGS. Потребуется объяснить причину.`}
                      type="warning"
                      showIcon
                      icon={<AlertTriangle size={16} />}
                    />
                  ) : (
                    <Alert
                      message={`Недостача: ${discrepancy.toFixed(2)} KGS. Потребуется объяснить причину.`}
                      type="error"
                      showIcon
                      icon={<AlertTriangle size={16} />}
                    />
                  )}
                </div>
              )}

              {discrepancy !== 0 && (
                <Input
                  label="Объяснение расхождения (комментарий)"
                  value={closingNote}
                  onChange={(e) => setClosingNote(e.target.value)}
                  placeholder="Укажите причину излишка или недостачи"
                  required
                />
              )}

              <div className={styles.actions}>
                <Button type="button" variant="secondary" onClick={onClose} disabled={isClosing}>
                  Отмена
                </Button>
                <Button type="submit" variant="primary" loading={isClosing} danger>
                  Закрыть смену и распечатать Z-отчет
                </Button>
              </div>
            </form>
          )}

          {type === 'x' && (
            <div className={styles.actionsX}>
              <Button variant="secondary" onClick={onClose}>
                Закрыть
              </Button>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
};

export default ShiftReportModal;
