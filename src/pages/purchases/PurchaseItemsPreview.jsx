import { Modal } from 'antd';
import styles from '../sales/SaleItemsPreview.module.scss';

const getPurchaseItems = (purchase) => (Array.isArray(purchase?.items) ? purchase.items : []);
const getItemTitle = (item, index) =>
  item.product_name || item.product?.name || item.name || `Товар #${index + 1}`;
const getItemSku = (item) => item.sku || item.product_sku || item.product?.sku || '';
const getItemBarcode = (item) => item.barcode || item.product_barcode || item.product?.barcode || '';
const getUnitLabel = (item) => item.unit_display || item.unit || 'ед.';
const formatDate = (value) => (value ? new Date(value).toLocaleDateString('ru-RU') : '-');
const formatMoney = (value) => `${Number(value || 0).toLocaleString('ru-RU')} KGS`;

const getPackageText = (item) => {
  if (!item?.package_name || !item?.package_quantity) {
    return null;
  }

  return `${item.package_quantity} ${item.package_name} = ${item.quantity || 0} ${getUnitLabel(item)}`;
};

const PurchaseItemsPreview = ({ purchase, open, onClose }) => {
  const items = getPurchaseItems(purchase);

  return (
    <Modal
      title={`Товары закупки ${purchase?.number || ''}`}
      open={open}
      onCancel={onClose}
      footer={null}
      width={900}
      destroyOnHidden
    >
      <div className={styles.summary}>
        <div className={styles.number}>{purchase?.number || '-'}</div>
        <div>
          {purchase?.supplier_name || purchase?.supplier?.name || '-'} · {formatDate(purchase?.date)}
        </div>
        <div>Сумма: {formatMoney(purchase?.total_amount)}</div>
      </div>

      {items.length === 0 ? (
        <div className={styles.empty}>В этой закупке пока нет позиций</div>
      ) : (
        <>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>№</th>
                  <th>Товар</th>
                  <th>Ед.</th>
                  <th>Количество</th>
                  <th>Цена</th>
                  <th>Сумма</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => (
                  <tr key={item.id || `${purchase?.id}-${index}`}>
                    <td>{index + 1}</td>
                    <td>
                      <p className={styles.itemName}>{getItemTitle(item, index)}</p>
                      <div className={styles.itemMeta}>
                        {[getItemSku(item), getItemBarcode(item)].filter(Boolean).join(' | ') || '-'}
                      </div>
                    </td>
                    <td>{getUnitLabel(item)}</td>
                    <td>
                      <div className={styles.quantity}>
                        {item.quantity || 0} {getUnitLabel(item)}
                      </div>
                      {getPackageText(item) ? (
                        <div className={styles.quantitySub}>{getPackageText(item)}</div>
                      ) : null}
                    </td>
                    <td className={styles.money}>{formatMoney(item.price)}</td>
                    <td className={styles.money}>{formatMoney(item.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={styles.mobileList}>
            {items.map((item, index) => (
              <article
                className={styles.mobileCard}
                key={item.id || `${purchase?.id}-mobile-${index}`}
              >
                <div className={styles.mobileHeader}>
                  <div>
                    <div className={styles.mobileIndex}>Позиция {index + 1}</div>
                    <p className={styles.itemName}>{getItemTitle(item, index)}</p>
                    <div className={styles.itemMeta}>
                      {[getItemSku(item), getItemBarcode(item)].filter(Boolean).join(' | ') || '-'}
                    </div>
                  </div>
                </div>
                <div className={styles.mobileGrid}>
                  <div className={styles.field}>
                    <span className={styles.label}>Единица</span>
                    <span className={styles.value}>{getUnitLabel(item)}</span>
                  </div>
                  <div className={styles.field}>
                    <span className={styles.label}>Количество</span>
                    <span className={styles.value}>
                      {item.quantity || 0} {getUnitLabel(item)}
                    </span>
                  </div>
                  {getPackageText(item) ? (
                    <div className={styles.field}>
                      <span className={styles.label}>Упаковка</span>
                      <span className={styles.value}>{getPackageText(item)}</span>
                    </div>
                  ) : null}
                  <div className={styles.field}>
                    <span className={styles.label}>Цена</span>
                    <span className={styles.value}>{formatMoney(item.price)}</span>
                  </div>
                  <div className={styles.field}>
                    <span className={styles.label}>Сумма</span>
                    <span className={styles.value}>{formatMoney(item.total)}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </Modal>
  );
};

export default PurchaseItemsPreview;
