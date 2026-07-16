import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Alert, Spin, message } from 'antd';
import { Card, Button } from '@/components/ui';
import { useGetDashboardQuery } from '@/api/reportApi';
import { useGetSalesWarehouseQueueQuery, useUnloadSaleMutation } from '@/api/saleApi';
import { selectCurrentUser } from '@store/slices/authSlice';
import { getRows } from '@/utils/apiList';
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  CircleDollarSign,
  ClipboardCheck,
  Package,
  ShoppingCart,
  Truck,
  Undo2,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import styles from './HomePage.module.scss';

const ROLE_GROUPS = {
  admin: ['super_admin', 'company_admin', 'manager'],
  warehouse: ['warehouse_worker', 'warehouse_keeper'],
  agent: ['agent'],
  driver: ['driver'],
  cashier: ['cashier'],
};

const formatMoney = (value) => `${Number(value || 0).toLocaleString('ru-RU')} KGS`;
const formatCount = (value) => Number(value || 0).toLocaleString('ru-RU');
const formatDate = (value) => (value ? new Date(value).toLocaleDateString('ru-RU') : '-');

const getRoleView = (role) => {
  if (ROLE_GROUPS.admin.includes(role)) {
    return 'admin';
  }

  if (ROLE_GROUPS.warehouse.includes(role)) {
    return 'warehouse';
  }

  if (ROLE_GROUPS.agent.includes(role)) {
    return 'agent';
  }

  if (ROLE_GROUPS.driver.includes(role)) {
    return 'driver';
  }

  if (ROLE_GROUPS.cashier.includes(role)) {
    return 'cashier';
  }

  return 'default';
};

const StatCard = ({ title, value, icon: Icon, tone = 'blue', subtitle }) => (
  <Card>
    <div className={styles.statCard}>
      <div>
        <div className={styles.statTitle}>{title}</div>
        <div className={`${styles.statValue} ${styles[tone]}`}>{value}</div>
        {subtitle ? <div className={styles.statSubtitle}>{subtitle}</div> : null}
      </div>
      <div className={`${styles.iconWrapper} ${styles[tone]}`}>
        <Icon size={20} />
      </div>
    </div>
  </Card>
);

const QueueCard = ({ title, count, onClick }) => (
  <button type="button" className={styles.queueCard} onClick={onClick}>
    <span className={styles.queueTitle}>{title}</span>
    <span className={styles.queueMeta}>
      {/* Карточка бывает и просто ссылкой — тогда счётчика нет */}
      {count === undefined ? null : <strong>{formatCount(count)}</strong>}
      <ArrowRight size={16} />
    </span>
  </button>
);

const SectionCard = ({ title, children, extra }) => (
  <Card title={title} extra={extra}>
    {children}
  </Card>
);

const EmptyDashboard = () => (
  <div className={styles.emptyDashboard}>
    <h2>Главная страница</h2>
    <p>Для этой роли отдельный обзор не настроен. Рабочие разделы доступны через меню слева.</p>
  </div>
);

const HomePage = () => {
  const navigate = useNavigate();
  const currentUser = useSelector(selectCurrentUser);
  const role = currentUser?.role;
  const roleView = getRoleView(role);
  // Сводка по компании кассиру закрыта на бэке — не дёргаем её, чтобы не ловить 403.
  const { data, isLoading, error } = useGetDashboardQuery(undefined, {
    skip: roleView === 'cashier',
  });
  const {
    data: saleQueueData,
    isLoading: isLoadingSaleQueue,
    error: saleQueueError,
  } = useGetSalesWarehouseQueueQuery(undefined, { skip: roleView !== 'warehouse' });
  const [unloadSale, { isLoading: isUnloadingSale }] = useUnloadSaleMutation();
  const saleQueue = getRows(saleQueueData);

  const handleUnloadSale = async (sale) => {
    try {
      await unloadSale({ id: sale.id }).unwrap();
      message.success('Продажа выгружена');
    } catch (unloadError) {
      message.error(unloadError?.data?.detail || 'Не удалось выгрузить продажу');
    }
  };

  if (isLoading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>
          <Spin size="large" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.container}>
        <Alert
          type="error"
          showIcon
          message="Не удалось загрузить главную страницу"
          description={error?.data?.detail || 'Проверьте доступ и попробуйте снова.'}
        />
      </div>
    );
  }

  const renderAdmin = () => {
    const sales = data?.sales || {};
    const purchases = data?.purchases || {};
    const finance = data?.finance || {};
    const warehouse = data?.warehouse || {};
    const queues = data?.queues || {};

    return (
      <>
        <div className={styles.hero}>
          <div>
            <h1 className={styles.title}>Панель управления</h1>
            <p className={styles.subtitle}>Продажи, закупки, кассы и рабочие очереди в одном месте.</p>
          </div>
          <div className={styles.heroBadge}>
            <span>Баланс касс</span>
            <strong>{formatMoney(finance.cashboxes_total_balance)}</strong>
          </div>
        </div>

        <div className={styles.grid}>
          <StatCard title="Продажи сегодня" value={formatMoney(sales.today_total)} icon={CircleDollarSign} tone="green" />
          <StatCard title="Продажи за месяц" value={formatMoney(sales.month_total)} icon={ShoppingCart} tone="blue" />
          <StatCard title="Оплаты на проверке" value={formatCount(sales.payment_pending_count)} icon={ClipboardCheck} tone="amber" />
          <StatCard title="Оплата отклонена" value={formatCount(sales.payment_rejected_count)} icon={XCircle} tone="red" />
        </div>

        <div className={styles.widgets}>
          <SectionCard title="Очереди">
            <div className={styles.queueGrid}>
              <QueueCard title="Продажи на выгрузку" count={queues.sales_warehouse_queue} onClick={() => navigate('/sales/warehouse-queue')} />
              <QueueCard title="Оплаты на проверке" count={queues.sales_payment_review} onClick={() => navigate('/sales/payment-review')} />
              <QueueCard title="Назначить водителя" count={queues.purchase_assign_driver} onClick={() => navigate('/purchases')} />
              <QueueCard title="Закупки на приемку" count={queues.purchase_ready_for_receiving} onClick={() => navigate('/purchases/receiving')} />
            </div>
          </SectionCard>

          <SectionCard title="Финансы">
            <div className={styles.metricList}>
              <div><span>Платежи сегодня</span><strong>{formatMoney(finance.payments_today)}</strong></div>
              <div><span>Расходы сегодня</span><strong>{formatMoney(finance.expenses_today)}</strong></div>
              <div><span>Зарплаты к оплате</span><strong>{formatMoney(finance.salaries_pending_total)}</strong></div>
            </div>
          </SectionCard>

          <SectionCard title="Закупки">
            <div className={styles.metricList}>
              <div><span>Подтверждено</span><strong>{formatCount(purchases.confirmed_count)}</strong></div>
              <div><span>Назначено</span><strong>{formatCount(purchases.assigned_count)}</strong></div>
              <div><span>В пути</span><strong>{formatCount(purchases.in_transit_count)}</strong></div>
              <div><span>Прибыло</span><strong>{formatCount(purchases.arrived_count)}</strong></div>
              <div><span>Принято</span><strong>{formatCount(purchases.received_count)}</strong></div>
            </div>
          </SectionCard>

          <SectionCard title="Склад">
            <div className={styles.metricList}>
              <div><span>Мало остатков</span><strong>{formatCount(warehouse.low_stock_count)}</strong></div>
              <div><span>Товаров</span><strong>{formatCount(warehouse.products_count)}</strong></div>
              <div><span>Складов</span><strong>{formatCount(warehouse.warehouses_count)}</strong></div>
              <div><span>Завершено продаж</span><strong>{formatCount(sales.completed_count)}</strong></div>
            </div>
          </SectionCard>
        </div>
      </>
    );
  };

  const renderWarehouse = () => {
    const purchases = data?.purchases || {};
    const sales = data?.sales || {};

    return (
      <>
        <div className={styles.hero}>
          <div>
            <h1 className={styles.title}>Главная страница склада</h1>
            <p className={styles.subtitle}>Здесь кладовщик сразу видит очередь на приемку и продажи, которые нужно выгрузить.</p>
          </div>
        </div>

        <div className={styles.grid}>
          <StatCard title="Готово к приемке" value={formatCount(purchases.ready_for_receiving)} icon={Package} tone="blue" />
          <StatCard title="Принято сегодня" value={formatCount(purchases.received_today)} icon={CheckCircle2} tone="green" />
          <StatCard title="Продажи на выгрузку" value={formatCount(sales.warehouse_queue)} icon={Truck} tone="amber" />
          <StatCard title="Самовывоз ждет оплаты" value={formatCount(sales.pickup_payment_waiting)} icon={Wallet} tone="red" />
        </div>

        <div className={styles.widgets}>
          <SectionCard title="Рабочие очереди">
            <div className={styles.metricList}>
              <div><span>На выгрузку</span><strong>{formatCount(sales.warehouse_queue)}</strong></div>
              <div><span>На приемку</span><strong>{formatCount(purchases.ready_for_receiving)}</strong></div>
              <div><span>Самовывоз ждет оплаты</span><strong>{formatCount(sales.pickup_payment_waiting)}</strong></div>
            </div>
          </SectionCard>

          <SectionCard
            title="Продажи на выгрузку"
            extra={
              <Button variant="secondary" onClick={() => navigate('/sales/warehouse-queue')}>
                Открыть продажи
              </Button>
            }
          >
            {isLoadingSaleQueue ? <div className={styles.inlineState}>Загрузка очереди...</div> : null}
            {!isLoadingSaleQueue && saleQueueError ? (
              <div className={styles.inlineError}>Не удалось загрузить очередь продаж на выгрузку.</div>
            ) : null}
            {!isLoadingSaleQueue && !saleQueueError && saleQueue.length === 0 ? (
              <div className={styles.inlineState}>Сейчас нет продаж, которые нужно выгрузить.</div>
            ) : null}
            {!isLoadingSaleQueue && !saleQueueError && saleQueue.length > 0 ? (
              <div className={styles.taskList}>
                {saleQueue.map((sale) => (
                  <div key={sale.id} className={styles.taskItem}>
                    <div className={styles.taskInfo}>
                      <strong>{sale.number || `Продажа #${sale.id}`}</strong>
                      <span>{sale.customer_name || 'Клиент не указан'}</span>
                      <span>Дата: {formatDate(sale.date)}</span>
                      <span>Склад: {sale.warehouse_name || '-'}</span>
                    </div>
                    <div className={styles.taskMeta}>
                      <span>{formatMoney(sale.total_amount)}</span>
                      <Button
                        onClick={() => handleUnloadSale(sale)}
                        loading={isUnloadingSale}
                        disabled={isUnloadingSale}
                      >
                        Выгрузить
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </SectionCard>
        </div>
      </>
    );
  };

  const renderAgent = () => {
    const sales = data?.sales || {};
    const returns = data?.returns || {};
    const debts = data?.debts || {};

    return (
      <>
        <div className={styles.hero}>
          <div>
            <h1 className={styles.title}>Главная страница агента</h1>
            <p className={styles.subtitle}>Ваши клиенты, доставки и возвраты на одном экране.</p>
          </div>
        </div>

        <div className={styles.grid}>
          <StatCard title="Клиенты" value={formatCount(data?.customers_count)} icon={Users} tone="blue" />
          <StatCard title="Отгружено" value={formatCount(sales.shipped_count)} icon={Truck} tone="amber" />
          <StatCard title="Доставлено" value={formatCount(sales.delivered_count)} icon={CheckCircle2} tone="green" />
          <StatCard title="Недоставлено" value={formatCount(sales.not_delivered_count)} icon={XCircle} tone="red" />
        </div>

        <div className={styles.widgets}>
          <SectionCard title="Продажи">
            <div className={styles.metricList}>
              <div><span>Оплата на проверке</span><strong>{formatCount(sales.payment_pending_count)}</strong></div>
              <div><span>Завершено</span><strong>{formatCount(sales.completed_count)}</strong></div>
            </div>
          </SectionCard>

          <SectionCard title="Возвраты">
            <div className={styles.metricList}>
              <div><span>Черновики</span><strong>{formatCount(returns.draft_count)}</strong></div>
              <div><span>Подтверждено</span><strong>{formatCount(returns.confirmed_count)}</strong></div>
              <div><span>Сумма возвратов</span><strong>{formatMoney(returns.total_amount)}</strong></div>
            </div>
            <div className={styles.sectionActions}>
              <Button onClick={() => navigate('/sales/returns')}>
                <Undo2 size={16} />
                Открыть возвраты
              </Button>
            </div>
          </SectionCard>
        </div>
      </>
    );
  };

  const renderDriver = () => {
    const saleDeliveries = data?.sale_deliveries || {};
    const purchaseDeliveries = data?.purchase_deliveries || {};

    return (
      <>
        <div className={styles.hero}>
          <div>
            <h1 className={styles.title}>Главная страница водителя</h1>
            <p className={styles.subtitle}>Текущие доставки по продажам и закупкам.</p>
          </div>
        </div>

        <div className={styles.grid}>
          <StatCard title="Продажи в доставке" value={formatCount(saleDeliveries.shipped_count)} icon={Truck} tone="amber" />
          <StatCard title="Продажи доставлены" value={formatCount(saleDeliveries.delivered_count)} icon={CheckCircle2} tone="green" />
          <StatCard title="Закупки назначены" value={formatCount(purchaseDeliveries.assigned_count)} icon={Boxes} tone="blue" />
          <StatCard title="Закупки в пути" value={formatCount(purchaseDeliveries.in_transit_count)} icon={Package} tone="red" />
        </div>

        <div className={styles.widgets}>
          <SectionCard title="Статусы">
            <div className={styles.metricList}>
              <div><span>Оплата на проверке</span><strong>{formatCount(saleDeliveries.payment_pending_count)}</strong></div>
              <div><span>Недоставлено</span><strong>{formatCount(saleDeliveries.not_delivered_count)}</strong></div>
            </div>
          </SectionCard>
        </div>
      </>
    );
  };

  const renderCashier = () => (
    <>
      <div className={styles.hero}>
        <div>
          <h1 className={styles.title}>Рабочее место кассира</h1>
          <p className={styles.subtitle}>Продажи, товары и клиенты — всё, что нужно за прилавком.</p>
        </div>
      </div>

      <div className={styles.widgets}>
        <SectionCard title="Быстрый переход">
          <div className={styles.queueGrid}>
            <QueueCard title="Касса — пробить чек" onClick={() => navigate('/cashier')} />
            <QueueCard title="Продажи" onClick={() => navigate('/sales')} />
            <QueueCard title="Товары и остатки" onClick={() => navigate('/products')} />
            <QueueCard title="Клиенты" onClick={() => navigate('/customers')} />
          </div>
        </SectionCard>
      </div>
    </>
  );

  return (
    <div className={styles.container}>
      {roleView === 'admin' && renderAdmin()}
      {roleView === 'warehouse' && renderWarehouse()}
      {roleView === 'agent' && renderAgent()}
      {roleView === 'driver' && renderDriver()}
      {roleView === 'cashier' && renderCashier()}
      {roleView === 'default' && <EmptyDashboard />}
    </div>
  );
};

export default HomePage;
