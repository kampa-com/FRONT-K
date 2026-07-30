import styles from './FinanceStatCard.module.scss';

// Плитка ключевого показателя финансовой сводки.
const FinanceStatCard = ({ label, value, hint, icon: Icon, tone = 'default', rows = [] }) => (
  <div className={`${styles.card} ${styles[tone]}`}>
    <div className={styles.head}>
      <span className={styles.label}>{label}</span>
      {Icon && <Icon size={18} className={styles.icon} aria-hidden="true" />}
    </div>
    <strong className={styles.value}>{value}</strong>
    {hint && <span className={styles.hint}>{hint}</span>}
    {rows.length > 0 && (
      <dl className={styles.rows}>
        {rows.map((row) => (
          <div key={row.label} className={styles.row}>
            <dt className={styles.rowLabel}>{row.label}</dt>
            <dd className={`${styles.rowValue} ${row.tone ? styles[row.tone] : ''}`}>{row.value}</dd>
          </div>
        ))}
      </dl>
    )}
  </div>
);

export default FinanceStatCard;
