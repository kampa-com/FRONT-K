import { Dropdown, Tag } from 'antd';
import { ArrowDownCircle, ArrowUpCircle, FileText, LogOut, ChevronDown, Monitor } from 'lucide-react';
import { Button } from '@/components/ui';
import styles from './ShiftControlPanel.module.scss';

const ShiftControlPanel = ({ shift, onDeposit, onWithdraw, onXReport, onCloseShift }) => {
  if (!shift) return null;

  const formattedDate = shift.opened_at
    ? new Date(shift.opened_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    : '';

  // API antd v5: menu={{ items }} вместо устаревшего overlay={<Menu/>}
  const menu = {
    className: styles.dropdownMenu,
    items: [
      {
        key: 'deposit',
        label: 'Внесение денег',
        icon: <ArrowDownCircle size={16} />,
        onClick: onDeposit,
      },
      {
        key: 'withdraw',
        label: 'Выемка денег',
        icon: <ArrowUpCircle size={16} />,
        onClick: onWithdraw,
      },
      {
        key: 'xreport',
        label: 'Показать X-Отчет',
        icon: <FileText size={16} />,
        onClick: onXReport,
      },
      { type: 'divider' },
      {
        key: 'close',
        label: 'Закрыть смену (Z-Отчет)',
        icon: <LogOut size={16} />,
        danger: true,
        onClick: onCloseShift,
      },
    ],
  };

  return (
    <div className={styles.panel}>
      <div className={styles.shiftInfo}>
        <div className={styles.statusBadge}>
          <Tag color="success" className={styles.tag}>Смена Открыта</Tag>
        </div>
        <div className={styles.details}>
          <span className={styles.shiftNumber}>
            <strong>Смена №{shift.id}</strong>
          </span>
          <span className={styles.separator}>|</span>
          <span className={styles.cashboxName}>
            <Monitor size={14} className={styles.icon} />
            {shift.cashbox_name || shift.cashbox?.name || 'Касса'}
          </span>
          <span className={styles.separator}>|</span>
          <span className={styles.openedAt}>Открыта в {formattedDate}</span>
        </div>
      </div>

      <div className={styles.actions}>
        <Dropdown menu={menu} trigger={['click']}>
          <Button variant="secondary" className={styles.menuBtn}>
            Управление сменой <ChevronDown size={16} />
          </Button>
        </Dropdown>
      </div>
    </div>
  );
};

export default ShiftControlPanel;
