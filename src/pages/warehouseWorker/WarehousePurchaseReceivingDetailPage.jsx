import { useMemo } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Spin } from 'antd';
import { ArrowLeft, PackageCheck, Truck, UserRound, Warehouse } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { ROUTES } from '@/constants';
import { useGetPurchaseByIdQuery } from '@/api/purchaseApi';
import {
  getPurchaseDeliveryDriverName,
  getPurchaseStatusLabel,
  getPurchaseSupplierName,
  getPurchaseWarehouseName,
} from '@/pages/purchases/purchaseWorkflow';
import styles from './WarehousePurchaseReceivingDetailPage.module.scss';

const getRows = (items) => (Array.isArray(items) ? items : []);
const getItemName = (item, index) =>
  item.product_name || item.product?.name || item.name || `Товар #${index + 1}`;
const getItemUnit = (item) => item.unit_display || item.unit || 'ед.';
const formatDate = (value) => (value ? new Date(value).toLocaleDateString('ru-RU') : '-');
const formatMoney = (value) => `${Number(value || 0).toLocaleString('ru-RU')} KGS`;
const toQty = (value) => Number(value || 0).toFixed(2);

const normalizeQty = (value) => {
  const numeric = Number(value || 0);
  return Number.isInteger(numeric) ? String(numeric) : numeric.toFixed(2);
};

const getItemPackageMeta = (item) => {
  if (!item?.package_name || !item?.package_quantity) {
    return null;
  }

  const packageQuantity = Number(item.package_quantity || 0);
  const baseQuantity = Number(item.quantity || 0);

  if (packageQuantity <= 0 || baseQuantity <= 0) {
    return null;
  }

  return {
    packageName: item.package_name,
    unitsPerPackage: baseQuantity / packageQuantity,
  };
};

const formatQuantityWithBoxes = (value, item) => {
  const quantity = Number(value || 0);
  const baseText = `${toQty(quantity)} ${getItemUnit(item)}`;
  const packageMeta = getItemPackageMeta(item);

  if (!packageMeta || packageMeta.unitsPerPackage <= 0) {
    return baseText;
  }

  const packageCount = quantity / packageMeta.unitsPerPackage;
  return `${baseText} (${normalizeQty(packageCount)} ${packageMeta.packageName})`;
};

const WarehousePurchaseReceivingDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const backPath = location.state?.from || ROUTES.PURCHASE_RECEIVING;
  const { data: purchase, isLoading, error } = useGetPurchaseByIdQuery(id);

  const items = useMemo(() => getRows(purchase?.items), [purchase?.items]);

  const handleBack = () => navigate(backPath);

  if (error) {
    return (
      <div className={styles.page}>
        <Card>
          <div className={styles.errorState}>
            <p>Не удалось загрузить закупку для просмотра.</p>
            <Button onClick={handleBack}>Назад к приёмке</Button>
          </div>
        </Card>
      </div>
    );
  }

  if (isLoading || !purchase) {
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
          <PackageCheck className={styles.heroIcon} />
          <div>
            <h1>Закупка {purchase.number || `#${purchase.id}`}</h1>
            <p>Просмотр закупки и списка товаров для кладовщика</p>
          </div>
        </div>

        <div className={styles.badges}>
          <span className={styles.badge}>
            {purchase.status_display || getPurchaseStatusLabel(purchase.status)}
          </span>
        </div>

        <div className={styles.heroSummary}>
          <div className={styles.summaryCard}>
            <span>Поставщик</span>
            <strong>{purchase.supplier_name || getPurchaseSupplierName(purchase)}</strong>
          </div>
          <div className={styles.summaryCard}>
            <span>Склад</span>
            <strong>{purchase.warehouse_name || getPurchaseWarehouseName(purchase)}</strong>
          </div>
          <div className={styles.summaryCard}>
            <span>Сумма</span>
            <strong>{formatMoney(purchase.total_amount)}</strong>
          </div>
        </div>
      </section>

      <section className={styles.metaGrid}>
        <Card className={styles.metaCard}>
          <div className={styles.metaHead}>
            <Warehouse size={18} />
            <h2>Данные закупки</h2>
          </div>
          <div className={styles.metaRows}>
            <div>
              <span>Дата</span>
              <strong>{formatDate(purchase.date)}</strong>
            </div>
            <div>
              <span>Склад</span>
              <strong>{purchase.warehouse_name || getPurchaseWarehouseName(purchase)}</strong>
            </div>
            <div>
              <span>Сумма</span>
              <strong>{formatMoney(purchase.total_amount)}</strong>
            </div>
          </div>
        </Card>

        <Card className={styles.metaCard}>
          <div className={styles.metaHead}>
            <UserRound size={18} />
            <h2>Логистика</h2>
          </div>
          <div className={styles.metaRows}>
            <div>
              <span>Водитель</span>
              <strong>{purchase.delivery_driver_name || getPurchaseDeliveryDriverName(purchase)}</strong>
            </div>
            <div>
              <span>Статус</span>
              <strong>{purchase.status_display || getPurchaseStatusLabel(purchase.status)}</strong>
            </div>
          </div>
        </Card>

        <Card className={`${styles.metaCard} ${styles.noteCard}`}>
          <div className={styles.metaHead}>
            <Truck size={18} />
            <h2>Комментарий</h2>
          </div>
          <p className={styles.noteText}>
            {purchase.note || purchase.warehouse_note || 'Комментарий не указан'}
          </p>
        </Card>
      </section>

      <section className={styles.itemsSection}>
        <div className={styles.itemsHeader}>
          <div>
            <h2>Товары</h2>
            <p>{items.length} позиций в закупке.</p>
          </div>
        </div>

        <div className={styles.itemsList}>
          {items.map((item, index) => (
            <article className={styles.itemCard} key={item.id || `${purchase.id}-${index}`}>
              <div className={styles.itemTop}>
                <div>
                  <div className={styles.itemIndex}>Позиция {index + 1}</div>
                  <h3>{getItemName(item, index)}</h3>
                </div>
                <span className={styles.itemQty}>
                  {formatQuantityWithBoxes(item.quantity, item)}
                </span>
              </div>

              <div className={styles.itemGrid}>
                <div>
                  <span>Заказано</span>
                  <strong>
                    {formatQuantityWithBoxes(item.quantity, item)}
                  </strong>
                </div>
                <div>
                  <span>Цена</span>
                  <strong>{formatMoney(item.price)}</strong>
                </div>
                <div>
                  <span>Принято</span>
                  <strong>
                    {formatQuantityWithBoxes(item.accepted_quantity ?? 0, item)}
                  </strong>
                </div>
                <div>
                  <span>Возврат поставщику</span>
                  <strong>
                    {formatQuantityWithBoxes(item.returned_quantity ?? 0, item)}
                  </strong>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};

export default WarehousePurchaseReceivingDetailPage;
