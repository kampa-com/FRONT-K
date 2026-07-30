import styles from './FinanceTable.module.scss';

// Универсальная таблица финансовых разрезов.
// columns: [{ key, title, align, render(row) }]
// rows: строки данных; служебные строки помечаются variant: 'group' | 'total'.
const FinanceTable = ({ columns, rows, rowKey, caption, emptyText = 'Нет данных' }) => {
  const cellClass = (column) => (column.align === 'right' ? styles.right : undefined);

  return (
    <div className={styles.wrapper}>
      <table className={styles.table}>
        {caption && <caption className={styles.caption}>{caption}</caption>}
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={cellClass(column)}>
                {column.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className={styles.empty}>
                {emptyText}
              </td>
            </tr>
          ) : (
            rows.map((row, index) => (
              <tr
                key={rowKey ? rowKey(row, index) : index}
                className={row.variant ? styles[row.variant] : undefined}
              >
                {columns.map((column) => (
                  <td key={column.key} className={cellClass(column)}>
                    {column.render ? column.render(row, index) : row[column.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};

export default FinanceTable;
