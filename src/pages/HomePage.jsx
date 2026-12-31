import { Link, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Alert, Spin, message } from 'antd';
import { Card, Button } from '@/components/ui';
import { useGetDashboardQuery } from '@/api/reportApi';
import { useGetSalesWarehouseQueueQuery, useUnloadSaleMutation } from '@/api/saleApi';
import { selectCurrentUser } from '@store/slices/authSlice';
import { getRows } from '@/utils/apiList';
import { ROUTES } from '@/constants';
import { getCreateActions, getNavRole, getSections } from '@/navigation/navigation';
import {
  ArrowRight,
  Boxes,
  Check,
  CheckCircle2,
  CircleDollarSign,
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

const formatMoney = (value) => `${Number(value || 0).toLocaleString('ru-RU')} сом`;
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

const todayLabel = () => new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });

/** Крупные кнопки ежедневных дел: первое — главное, остальные рядом. */
const QuickActions = ({ role }) => {
  // Плитки — ежедневные дела; то, что открывается окном, остаётся в меню «Создать».
  const actions = getCreateActions(role).filter((action) => !action.modal);
  if (!actions.length) return null;

  return (
    <nav className={styles.actionsGrid} aria-label="Быстрые действия">
      {actions.map(({ label, to, icon: Icon }, index) => (
        <Link key={to} to={to} className={`${styles.action} ${index === 0 ? styles.actionMain : ''}`}>
          <Icon size={26} />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
};

/** Подсказка новой компании: пропадает сама, когда пробита первая продажа. */
const FirstSteps = ({ warehouse, sales, role }) => {
  if (role === 'super_admin' || Number(sales.completed_count) > 0) return null;

  const steps = [
    { label: 'Создайте склад или магазин', to: ROUTES.WAREHOUSE_CREATE, done: Number(warehouse.warehouses_count) > 0 },
    { label: 'Добавьте товары', to: ROUTES.PRODUCTS, done: Number(warehouse.products_count) > 0 },
    { label: 'Откройте кассу и пробейте первый чек', to: ROUTES.CASHIER_DESK, done: false },
  ];

  return (
    <SectionCard title="С чего начать">
      <ol className={styles.steps}>
        {steps.map((step, index) => (
          <li key={step.to} className={step.done ? styles.stepDone : undefined}>
            <span className={styles.stepMark}>{step.done ? <Check size={16} aria-label="Готово" /> : index + 1}</span>
            {step.done ? <span>{step.label}</span> : <Link to={step.to}>{step.label}</Link>}
          </li>
        ))}
      </ol>
    </SectionCard>
  );
};

const SectionCard = ({ title, children, extra }) => (
  <Card title={title} extra={extra}>
    {children}
  </Card>
);

/** Роль без своей сводки (бухгалтер, сотрудник): сразу показываем, куда можно пойти. */
const SectionLinks = ({ role }) => (
  <>
    <h1 className={styles.title}>Сегодня, {todayLabel()}</h1>
    <nav className={styles.actionsGrid} aria-label="Разделы">
      {getSections(role)
        .filter((section) => section.id !== 'home' && !section.footer)
        .map(({ id, label, to, icon: Icon }) => (
          <Link key={id} to={to} className={styles.action}>
            <Icon size={26} />
            <span>{label}</span>
          </Link>
        ))}
    </nav>
  </>
);

const HomePage = () => {
  const navigate = useNavigate();
  const currentUser = useSelector(selectCurrentUser);
  const role = currentUser?.role;
  const navRole = getNavRole(currentUser);
  const roleView = getRoleView(role);

  // Сводка по компании закрыта на бэке только кассиру — не дёргаем её.
  // Владелец сервиса раньше отсюда редиректился на «Клиенты сервиса» и своей
  // главной не имел; список компаний остался в меню, а сводку он видит как
  // администратор — по своей компании, а без привязки к ней по всем сразу.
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
    const finance = data?.finance || {};
    const warehouse = data?.warehouse || {};
    const queues = data?.queues || {};
    const tasks = [
      { title: 'Выгрузить проданный товар', count: queues.sales_warehouse_queue, to: ROUTES.SALE_WAREHOUSE_QUEUE },
      { title: 'Проверить оплату продажи', count: queues.sales_payment_review, to: ROUTES.SALE_PAYMENT_REVIEW },
      { title: 'Назначить водителя на закупку', count: queues.purchase_assign_driver, to: ROUTES.PURCHASES },
      { title: 'Принять закупку на склад', count: queues.purchase_ready_for_receiving, to: ROUTES.PURCHASE_RECEIVING },
      { title: 'Заказать товар, который заканчивается', count: warehouse.low_stock_count, to: ROUTES.REPORT_STOCK },
    ].filter((task) => Number(task.count) > 0);

    return (
      <>
        <h1 className={styles.title}>Сегодня, {todayLabel()}</h1>

        <FirstSteps warehouse={warehouse} sales={sales} role={role} />
        <QuickActions role={navRole} />

        <div className={styles.grid}>
          <StatCard title="Продажи сегодня" value={formatMoney(sales.today_total)} icon={CircleDollarSign} tone="green" />
          <StatCard title="Продажи за месяц" value={formatMoney(sales.month_total)} icon={ShoppingCart} tone="blue" />
          <StatCard title="Сейчас в кассах и на счетах" value={formatMoney(finance.cashboxes_total_balance)} icon={Wallet} tone="blue" />
        </div>

        <SectionCard title="Нужно сделать">
          {tasks.length ? (
            <div className={styles.queueGrid}>
              {tasks.map((task) => (
                <QueueCard key={task.title} title={task.title} count={task.count} onClick={() => navigate(task.to)} />
              ))}
            </div>
          ) : (
            <div className={styles.inlineState}>Срочных дел нет.</div>
          )}
        </SectionCard>
      </>
    );
  };

  const renderWarehouse = () => {
    const purchases = data?.purchases || {};
    const sales = data?.sales || {};

    return (
      <>
        <div>
          <h1 className={styles.title}>Работа на сегодня</h1>
          <p className={styles.subtitle}>Что принять на склад и что выгрузить.</p>
        </div>

        <div className={styles.grid}>
          <StatCard title="Готово к приемке" value={formatCount(purchases.ready_for_receiving)} icon={Package} tone="blue" />
          <StatCard title="Принято сегодня" value={formatCount(purchases.received_today)} icon={CheckCircle2} tone="green" />
          <StatCard title="Продажи на выгрузку" value={formatCount(sales.warehouse_queue)} icon={Truck} tone="amber" />
          <StatCard title="Самовывоз ждет оплаты" value={formatCount(sales.pickup_payment_waiting)} icon={Wallet} tone="red" />
        </div>

        <div className={styles.widgets}>
          <SectionCard
            title="Продажи на выгрузку"
            extra={
              <Button variant="secondary" onClick={() => navigate(ROUTES.SALE_WAREHOUSE_QUEUE)}>
                Открыть список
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

          <SectionCard title="Другая работа">
            <div className={styles.queueGrid}>
              <QueueCard title="Принять закупку" count={purchases.ready_for_receiving} onClick={() => navigate(ROUTES.PURCHASE_RECEIVING)} />
              <QueueCard title="Проверить товар сканером" onClick={() => navigate(ROUTES.WAREHOUSE_SCAN)} />
            </div>
          </SectionCard>
        </div>
      </>
    );
  };

  const renderAgent = () => {
    const sales = data?.sales || {};
    const returns = data?.returns || {};


    return (
      <>
        <div>
          <h1 className={styles.title}>Мои клиенты и продажи</h1>
          <p className={styles.subtitle}>Доставки и возвраты по вашим клиентам.</p>
        </div>

        <QuickActions role={role} />

        <div className={styles.grid}>
          <StatCard title="Клиенты" value={formatCount(data?.customers_count)} icon={Users} tone="blue" />
          <StatCard title="Отгружено" value={formatCount(sales.shipped_count)} icon={Truck} tone="amber" />
          <StatCard title="Доставлено" value={formatCount(sales.delivered_count)} icon={CheckCircle2} tone="green" />
          <StatCard title="Недоставлено" value={formatCount(sales.not_delivered_count)} icon={XCircle} tone="red" />
        </div>

        <div className={styles.widgets}>
          <SectionCard title="Продажи">
            <div className={styles.metricList}>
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
    const purchaseDeliveries = data?.purchase_deliveries || {};

    return (
      <>
        <div>
          <h1 className={styles.title}>Мои доставки</h1>
          <p className={styles.subtitle}>Текущие доставки по закупкам.</p>
        </div>

        <div className={styles.grid}>
          <StatCard title="Закупки назначены" value={formatCount(purchaseDeliveries.assigned_count)} icon={Boxes} tone="blue" />
          <StatCard title="Закупки в пути" value={formatCount(purchaseDeliveries.in_transit_count)} icon={Package} tone="red" />
        </div>

      </>
    );
  };

  const renderCashier = () => (
    <>
        <div>
          <h1 className={styles.title}>Что нужно сделать?</h1>
          <p className={styles.subtitle}>Чтобы продать товар, нажмите «Пробить чек».</p>
        </div>

      <QuickActions role={role} />

      <div className={styles.queueGrid}>
        <QueueCard title="Продажи и чеки" onClick={() => navigate(ROUTES.SALES)} />
        <QueueCard title="Товары и цены" onClick={() => navigate(ROUTES.PRODUCTS)} />
        <QueueCard title="Вернуть товар" onClick={() => navigate(ROUTES.SALE_RETURNS)} />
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
      {roleView === 'default' && <SectionLinks role={role} />}
    </div>
  );
};

export default HomePage;
