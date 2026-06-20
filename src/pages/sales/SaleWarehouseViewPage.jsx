import { useMemo } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Spin, message } from 'antd';
import { ArrowLeft, PackageCheck, ReceiptText, Truck } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { ROUTES } from '@/constants';
import { useGetSaleByIdQuery, useUnloadSaleMutation } from '@/api/saleApi';
import { selectCurrentUser } from '@/store/slices/authSlice';
import {
  canUseWarehouseQueue,
  getApiErrorMessage,
  getAvailableSaleActions,
  getDeliveryResponsibleLabel,
  getDeliveryStatusLabel,
  getSaleStatusLabel,
} from './saleWorkflow';
import styles from './SaleWarehouseViewPage.module.scss';

const formatDate = (value) => {
  if (!value) {
    return '-';
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('ru-RU');
};

const formatDateTime = (value) => {
  if (!value) {
    return '-';
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
};

const formatMoney = (value) => `${Number(value || 0).toLocaleString('ru-RU')} сом`;

const getRows = (items) => (Array.isArray(items) ? items : []);

const getItemTitle = (item, index) =>
  item.product_name || item.product?.name || `Товар #${index + 1}`;

const getItemSku = (item) => item.sku || item.product_sku || item.product?.sku || '';

const getItemBarcode = (item) => item.barcode || item.product_barcode || item.product?.barcode || '';

const getUnitLabel = (item) => item.unit_display || item.unit || 'ед.';

const getQuantityText = (item) => `${item.quantity || 0} ${getUnitLabel(item)}`;

const getPackageText = (item) => {
  if (!item?.package_name || !item?.package_quantity) {
    return null;
  }

  return `${item.package_quantity} ${item.package_name} = ${item.quantity || 0} ${getUnitLabel(item)}`;
};

const SaleWarehouseViewPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const currentUser = useSelector(selectCurrentUser);
  const backPath = location.state?.from || ROUTES.SALE_WAREHOUSE_QUEUE;
  const { data: sale, isLoading, error } = useGetSaleByIdQuery(id);
  const [unloadSale, { isLoading: isUnloadingSale }] = useUnloadSaleMutation();

  const items = useMemo(() => getRows(sale?.items), [sale?.items]);
  const actions = getAvailableSaleActions(sale || {}, currentUser);
  const canUnload = canUseWarehouseQueue(currentUser?.role) && actions.unload;

  const handleBack = () => {
    navigate(backPath);
  };

  const handleUnload = async () => {
    try {
      await unloadSale({ id: sale.id }).unwrap();
      message.success('Продажа выгружена со склада');
      navigate(backPath);
    } catch (unloadError) {
      console.error('Unload sale error:', unloadError);
      message.error(getApiErrorMessage(unloadError, 'Не удалось выгрузить продажу'));
    }
  };

  if (error) {
    return (
      <div className={styles.container}>
        <Card>
          <p>Не удалось загрузить заявку на отгрузку.</p>
          <Button onClick={handleBack}>Назад в очередь</Button>
        </Card>
      </div>
    );
  }

  if (isLoading || !sale) {
    return (
      <div className={styles.container}>
        <div style={{ textAlign: 'center', padding: '100px' }}>
          <Spin size="large" />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <div className={styles.titleSection}>
            <ReceiptText className={styles.icon} />
            <div>
              <h1 className={styles.title}>Лист отгрузки {sale.number || `#${sale.id}`}</h1>
              <p className={styles.subtitle}>Список товаров к отгрузке без режима редактирования</p>
            </div>
          </div>
          <div className={styles.statusRow}>
            <span className={styles.statusBadge}>{getSaleStatusLabel(sale.status, sale.status_display, sale.submitted_to_admin_at)}</span>
            <span className={styles.statusBadge}>{getDeliveryStatusLabel(sale.delivery_status, sale.delivery_status_display)}</span>
          </div>
        </div>

        <div className={styles.headerActions}>
          <Button variant="ghost" onClick={handleBack}>
            <ArrowLeft size={18} />
            Назад в очередь
          </Button>
          {canUnload ? (
            <Button loading={isUnloadingSale} onClick={handleUnload}>
              <PackageCheck size={16} />
              Отгрузить
            </Button>
          ) : null}
        </div>
      </div>

      <Card>
        <div className={styles.metaGrid}>
          <section className={styles.metaCard}>
            <p className={styles.metaLabel}>Клиент</p>
            <p className={styles.metaValue}>{sale.customer_name || '-'}</p>
            <p className={styles.metaText}>Дата: {formatDate(sale.date)}</p>
            <p className={styles.metaText}>Сумма: {formatMoney(sale.total_amount)}</p>
          </section>

          <section className={styles.metaCard}>
            <p className={styles.metaLabel}>Склад</p>
            <p className={styles.metaValue}>{sale.warehouse_name || '-'}</p>
            <p className={styles.metaText}>Доставка: {getDeliveryResponsibleLabel(sale)}</p>
            <p className={styles.metaText}>Агент: {sale.assigned_agent_name || '-'}</p>
          </section>

          <section className={styles.metaCard}>
            <p className={styles.metaLabel}>Контроль отгрузки</p>
            <p className={styles.metaText}>Отгружено: {formatDateTime(sale.unloaded_at)}</p>
            <p className={styles.metaText}>Доставлено: {formatDateTime(sale.delivered_at)}</p>
            <p className={styles.metaText}>Оплачено: {formatMoney(sale.paid_amount)}</p>
          </section>

          <section className={styles.metaCard}>
            <p className={styles.metaLabel}>Комментарий</p>
            <p className={styles.note}>{sale.note || sale.warehouse_note || 'Комментарий не указан'}</p>
          </section>
        </div>
      </Card>

      <Card>
        <div className={styles.itemsSection}>
          <div className={styles.itemsHeader}>
            <h2 className={styles.itemsTitle}>Товары к отгрузке</h2>
            <span className={styles.itemsCount}>{items.length} позиций</span>
          </div>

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
                  <th>Комментарий</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => (
                  <tr key={item.id || `${sale.id}-${index}`}>
                    <td>{index + 1}</td>
                    <td>
                      <p className={styles.itemName}>{getItemTitle(item, index)}</p>
                      <div className={styles.itemMeta}>
                        {[getItemSku(item), getItemBarcode(item)].filter(Boolean).join(' | ') || '-'}
                      </div>
                    </td>
                    <td>{getUnitLabel(item)}</td>
                    <td>
                      <div className={styles.quantityMain}>{getQuantityText(item)}</div>
                      {getPackageText(item) ? (
                        <div className={styles.quantitySub}>{getPackageText(item)}</div>
                      ) : null}
                    </td>
                    <td className={styles.money}>{formatMoney(item.price)}</td>
                    <td className={styles.money}>{formatMoney(item.total)}</td>
                    <td>{item.note || item.reason || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={styles.mobileList}>
            {items.map((item, index) => (
              <article className={styles.itemCard} key={item.id || `${sale.id}-mobile-${index}`}>
                <div className={styles.itemCardTop}>
                  <div>
                    <div className={styles.itemCardIndex}>Позиция {index + 1}</div>
                    <p className={styles.itemName}>{getItemTitle(item, index)}</p>
                    <div className={styles.itemMeta}>
                      {[getItemSku(item), getItemBarcode(item)].filter(Boolean).join(' | ') || '-'}
                    </div>
                  </div>
                  <Truck className={styles.icon} size={18} />
                </div>

                <div className={styles.itemCardGrid}>
                  <div className={styles.itemCardField}>
                    <span className={styles.itemCardLabel}>Единица</span>
                    <span className={styles.itemCardValue}>{getUnitLabel(item)}</span>
                  </div>
                  <div className={styles.itemCardField}>
                    <span className={styles.itemCardLabel}>Количество</span>
                    <span className={styles.itemCardValue}>{getQuantityText(item)}</span>
                  </div>
                  {getPackageText(item) ? (
                    <div className={styles.itemCardField}>
                      <span className={styles.itemCardLabel}>Упаковка</span>
                      <span className={styles.itemCardValue}>{getPackageText(item)}</span>
                    </div>
                  ) : null}
                  <div className={styles.itemCardField}>
                    <span className={styles.itemCardLabel}>Цена</span>
                    <span className={styles.itemCardValue}>{formatMoney(item.price)}</span>
                  </div>
                  <div className={styles.itemCardField}>
                    <span className={styles.itemCardLabel}>Сумма</span>
                    <span className={styles.itemCardValue}>{formatMoney(item.total)}</span>
                  </div>
                  <div className={styles.itemCardField}>
                    <span className={styles.itemCardLabel}>Комментарий</span>
                    <span className={styles.itemCardValue}>{item.note || item.reason || '-'}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
};

export default SaleWarehouseViewPage;
