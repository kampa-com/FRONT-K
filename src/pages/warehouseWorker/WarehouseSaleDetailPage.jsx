import { useMemo } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Spin, message } from 'antd';
import { ArrowLeft, PackageCheck, ReceiptText, Truck, UserRound, Warehouse } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { ROUTES } from '@/constants';
import { useGetSaleByIdQuery, useUnloadSaleMutation } from '@/api/saleApi';
import {
  getApiErrorMessage,
  getDeliveryResponsibleLabel,
  getDeliveryStatusLabel,
  getSaleStatusLabel,
} from '@/pages/sales/saleWorkflow';
import styles from './WarehouseSaleDetailPage.module.scss';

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

const getPackageText = (item) => {
  if (!item?.package_name || !item?.package_quantity) {
    return null;
  }

  return `${item.package_quantity} ${item.package_name} = ${item.quantity || 0} ${getUnitLabel(item)}`;
};

const WarehouseSaleDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const backPath = location.state?.from || ROUTES.SALE_WAREHOUSE_QUEUE;
  const { data: sale, isLoading, error } = useGetSaleByIdQuery(id);
  const [unloadSale, { isLoading: isUnloadingSale }] = useUnloadSaleMutation();

  const items = useMemo(() => getRows(sale?.items), [sale?.items]);

  const handleBack = () => navigate(backPath);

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
      <div className={styles.page}>
        <Card>
          <div className={styles.errorState}>
            <p>Не удалось загрузить детали заявки для склада.</p>
            <Button onClick={handleBack}>Назад в очередь</Button>
          </div>
        </Card>
      </div>
    );
  }

  if (isLoading || !sale) {
    return (
      <div className={styles.page}>
        <div className={styles.loadingState}>
          <Spin size="large" />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <Button variant="ghost" onClick={handleBack}>
          <ArrowLeft size={18} />
          Назад
        </Button>
      </div>

      <section className={styles.hero}>
        <div className={styles.heroTitle}>
          <ReceiptText className={styles.heroIcon} />
          <div>
            <h1>Отгрузка {sale.number || `#${sale.id}`}</h1>
            <p>Отдельная страница кладовщика для сборки и выгрузки заказа</p>
          </div>
        </div>

        <div className={styles.badges}>
          <span className={styles.badge}>{getSaleStatusLabel(sale.status, sale.status_display)}</span>
          <span className={styles.badge}>
            {getDeliveryStatusLabel(sale.delivery_status, sale.delivery_status_display)}
          </span>
        </div>

        <div className={styles.heroSummary}>
          <div className={styles.summaryCard}>
            <span>Клиент</span>
            <strong>{sale.customer_name || '-'}</strong>
          </div>
          <div className={styles.summaryCard}>
            <span>Склад</span>
            <strong>{sale.warehouse_name || '-'}</strong>
          </div>
          <div className={styles.summaryCard}>
            <span>Сумма</span>
            <strong>{formatMoney(sale.total_amount)}</strong>
          </div>
        </div>
      </section>

      <section className={styles.metaGrid}>
        <Card className={styles.metaCard}>
          <div className={styles.metaHead}>
            <Warehouse size={18} />
            <h2>Данные по отгрузке</h2>
          </div>
          <div className={styles.metaRows}>
            <div><span>Дата</span><strong>{formatDate(sale.date)}</strong></div>
            <div><span>Склад</span><strong>{sale.warehouse_name || '-'}</strong></div>
            <div><span>Доставка</span><strong>{getDeliveryResponsibleLabel(sale)}</strong></div>
            <div><span>Оплачено</span><strong>{formatMoney(sale.paid_amount)}</strong></div>
          </div>
        </Card>

        <Card className={styles.metaCard}>
          <div className={styles.metaHead}>
            <UserRound size={18} />
            <h2>Ответственные</h2>
          </div>
          <div className={styles.metaRows}>
            <div><span>Агент</span><strong>{sale.assigned_agent_name || '-'}</strong></div>
            <div><span>Отгружено</span><strong>{formatDateTime(sale.unloaded_at)}</strong></div>
            <div><span>Доставлено</span><strong>{formatDateTime(sale.delivered_at)}</strong></div>
          </div>
        </Card>

        <Card className={`${styles.metaCard} ${styles.noteCard}`}>
          <div className={styles.metaHead}>
            <Truck size={18} />
            <h2>Комментарий</h2>
          </div>
          <p className={styles.noteText}>
            {sale.note || sale.warehouse_note || 'Комментарий не указан'}
          </p>
        </Card>
      </section>

      <section className={styles.itemsSection}>
        <div className={styles.itemsHeader}>
          <div>
            <h2>Товары к отгрузке</h2>
            <p>{items.length} позиций для сборки</p>
          </div>
          <Button
            className={styles.desktopAction}
            loading={isUnloadingSale}
            onClick={handleUnload}
          >
            <PackageCheck size={16} />
            Выгрузить
          </Button>
        </div>

        <div className={styles.itemsList}>
          {items.map((item, index) => (
            <article className={styles.itemCard} key={item.id || `${sale.id}-${index}`}>
              <div className={styles.itemTop}>
                <div>
                  <div className={styles.itemIndex}>Позиция {index + 1}</div>
                  <h3>{getItemTitle(item, index)}</h3>
                  <p>{[getItemSku(item), getItemBarcode(item)].filter(Boolean).join(' | ') || '-'}</p>
                </div>
                <span className={styles.itemTotal}>{formatMoney(item.total)}</span>
              </div>

              <div className={styles.itemGrid}>
                <div>
                  <span>Единица</span>
                  <strong>{getUnitLabel(item)}</strong>
                </div>
                <div>
                  <span>Количество</span>
                  <strong>
                    {item.quantity || 0} {getUnitLabel(item)}
                  </strong>
                </div>
                {getPackageText(item) ? (
                  <div>
                    <span>Упаковка</span>
                    <strong>{getPackageText(item)}</strong>
                  </div>
                ) : null}
                <div>
                  <span>Цена</span>
                  <strong>{formatMoney(item.price)}</strong>
                </div>
                <div>
                  <span>Комментарий</span>
                  <strong>{item.note || item.reason || '-'}</strong>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className={styles.mobileActionBar}>
        <Button loading={isUnloadingSale} onClick={handleUnload}>
          <PackageCheck size={16} />
          Выгрузить со склада
        </Button>
      </div>
    </div>
  );
};

export default WarehouseSaleDetailPage;
