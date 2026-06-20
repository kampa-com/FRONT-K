import { ROLES } from '@/constants';

export const ADMIN_SALE_ROLES = [ROLES.MANAGER, ROLES.COMPANY_ADMIN, ROLES.SUPER_ADMIN];
export const WAREHOUSE_SALE_ROLES = [
  ...ADMIN_SALE_ROLES,
  ROLES.WAREHOUSE_WORKER,
  ROLES.WAREHOUSE_KEEPER,
];
export const DELIVERY_SALE_ROLES = [...ADMIN_SALE_ROLES, ROLES.AGENT];
export const PAYMENT_REVIEW_ROLES = ADMIN_SALE_ROLES;

export const SALE_STATUS_OPTIONS = [
  { value: 'draft', label: 'Черновик' },
  { value: 'confirmed', label: 'Подтверждена' },
  { value: 'shipped', label: 'Отгружена' },
  { value: 'delivered', label: 'Доставлена' },
  { value: 'payment_pending', label: 'Оплата на проверке' },
  { value: 'payment_rejected', label: 'Оплата отклонена' },
  { value: 'completed', label: 'Завершена' },
  { value: 'cancelled', label: 'Отменена' },
];

export const DELIVERY_STATUS_OPTIONS = [
  { value: 'pending', label: 'Ожидает' },
  { value: 'delivered', label: 'Доставлен' },
  { value: 'not_delivered', label: 'Не доставлен' },
];

export const SALE_SET_STATUS_OPTIONS = SALE_STATUS_OPTIONS.filter(({ value }) =>
  ['draft', 'confirmed', 'shipped', 'delivered', 'payment_pending', 'payment_rejected'].includes(
    value
  )
);

export const FINAL_SALE_STATUSES = ['completed', 'cancelled'];

export const DELIVERY_RESPONSIBLE_OPTIONS = [
  { value: 'agent', label: 'Агент' },
  { value: 'pickup', label: 'Самовывоз' },
];

export const getEntityId = (value) => value?.id || value || null;

export const isSubmittedToAdmin = (sale) => Boolean(sale?.submitted_to_admin_at);

export const isAdminSaleRole = (role) => ADMIN_SALE_ROLES.includes(role);
export const canUseWarehouseQueue = (role) => WAREHOUSE_SALE_ROLES.includes(role);
export const canUseDeliveryCabinet = (role) => DELIVERY_SALE_ROLES.includes(role);
export const canReviewPayments = (role) => PAYMENT_REVIEW_ROLES.includes(role);

const hasBrokenEncoding = (value) => /(?:Гђ|Г‘|Р)/.test(value?.slice(0, 2) || '');

export const getSaleStatusLabel = (status, statusDisplay, submittedToAdminAt = null) =>
  (status === 'draft' && submittedToAdminAt
    ? '\u041e\u0442\u043f\u0440\u0430\u0432\u043b\u0435\u043d\u043e \u0430\u0434\u043c\u0438\u043d\u0443'
    : null) ||
  (statusDisplay && !hasBrokenEncoding(statusDisplay) ? statusDisplay : null) ||
  SALE_STATUS_OPTIONS.find((option) => option.value === status)?.label ||
  status ||
  '-';

export const getSaleStatusTone = (status) => {
  switch (status) {
    case 'draft':
      return 'draft';
    case 'delivered':
    case 'completed':
      return 'completed';
    case 'payment_rejected':
    case 'cancelled':
      return 'cancelled';
    default:
      return 'pending';
  }
};

export const getDeliveryStatusLabel = (status, statusDisplay) =>
  (statusDisplay && !hasBrokenEncoding(statusDisplay) ? statusDisplay : null) ||
  DELIVERY_STATUS_OPTIONS.find((option) => option.value === status)?.label ||
  status ||
  '-';

export const getDeliveryResponsibleLabel = (sale) => {
  if (sale.delivery_responsible_type === 'pickup') {
    return 'Самовывоз';
  }

  return sale.assigned_agent_name || 'Агент не назначен';
};

export const canEditSale = (sale, user) => {
  if (!sale || !user) {
    return false;
  }

  if (isAdminSaleRole(user.role)) {
    return !FINAL_SALE_STATUSES.includes(sale.status);
  }

  return sale.status === 'draft' && !isSubmittedToAdmin(sale) && user.role === ROLES.AGENT;
};

export const canDeleteSale = (sale, user) => {
  if (isAdminSaleRole(user?.role)) {
    return !FINAL_SALE_STATUSES.includes(sale?.status);
  }

  return user?.role === ROLES.AGENT && sale?.status === 'draft' && !isSubmittedToAdmin(sale);
};

export const canCancelSale = (sale, user) =>
  isAdminSaleRole(user?.role) && !FINAL_SALE_STATUSES.includes(sale?.status);

export const canOperateDelivery = (sale, user) => {
  if (!sale || !user) {
    return false;
  }

  if (isAdminSaleRole(user.role)) {
    return true;
  }

  if (user.role === ROLES.AGENT) {
    const assignedAgentId = getEntityId(sale.assigned_agent ?? sale.assigned_agent_id);

    return (
      sale.delivery_responsible_type === 'agent' &&
      (!assignedAgentId || String(assignedAgentId) === String(getEntityId(user.id)))
    );
  }

  return false;
};

export const getAvailableSaleActions = (sale, user) => {
  const role = user?.role;
  const admin = isAdminSaleRole(role);
  const agent = role === ROLES.AGENT;
  const deliveryOwner = canOperateDelivery(sale, user);
  const warehouseRole = canUseWarehouseQueue(role);
  const paymentReviewer = canReviewPayments(role);
  const canMarkPaidRole =
    admin ||
    role === ROLES.AGENT ||
    role === ROLES.WAREHOUSE_WORKER ||
    role === ROLES.WAREHOUSE_KEEPER;

  return {
    confirm:
      sale.status === 'draft' &&
      ((admin && isSubmittedToAdmin(sale)) || (agent && !isSubmittedToAdmin(sale))),
    cancel: canCancelSale(sale, user),
    unload: warehouseRole && sale.status === 'confirmed',
    markDelivered: deliveryOwner && sale.status === 'shipped',
    markNotDelivered: deliveryOwner && sale.status === 'shipped',
    markPaid:
      canMarkPaidRole && ['delivered', 'payment_rejected'].includes(sale.status),
    approvePayment: paymentReviewer && sale.status === 'payment_pending',
    rejectPayment: paymentReviewer && sale.status === 'payment_pending',
    edit: canEditSale(sale, user),
    delete: canDeleteSale(sale, user),
  };
};

const isInsufficientStockError = (error) => error?.data?.code === 'insufficient_stock';

const formatInsufficientStockItem = (item) => {
  const unitSuffix = item?.unit ? ` ${item.unit}` : '';
  const productLabel = item?.product_name || `Товар #${item?.product_id}`;

  return `${productLabel}: нужно ${item?.required || '0'}${unitSuffix}, доступно ${
    item?.available || '0'
  }${unitSuffix}, не хватает ${item?.missing || '0'}${unitSuffix}`;
};

const getInsufficientStockMessages = (error) => {
  if (!isInsufficientStockError(error)) {
    return [];
  }

  const items = Array.isArray(error?.data?.items) ? error.data.items : [];
  const detail = error?.data?.detail || 'Недостаточно товара на складе.';

  return [detail, ...items.map(formatInsufficientStockItem)];
};

export const getApiErrorMessage = (error, fallback) => {
  if (isInsufficientStockError(error)) {
    const [detail, firstItemMessage] = getInsufficientStockMessages(error);
    return firstItemMessage ? `${detail} ${firstItemMessage}` : detail;
  }

  if (!error?.data) {
    return fallback;
  }

  if (typeof error.data === 'string') {
    return error.data;
  }

  if (error.data.detail) {
    return error.data.detail;
  }

  const firstEntry = Object.entries(error.data)[0];

  if (!firstEntry) {
    return fallback;
  }

  const [field, value] = firstEntry;
  return `${field}: ${Array.isArray(value) ? value[0] : value}`;
};

export const showApiErrors = (error, messageApi, fallback) => {
  if (isInsufficientStockError(error)) {
    getInsufficientStockMessages(error).forEach((text) => messageApi.error(text));
    return;
  }

  if (error?.data && typeof error.data === 'object' && !error.data.detail) {
    Object.entries(error.data).forEach(([field, value]) => {
      messageApi.error(`${field}: ${Array.isArray(value) ? value[0] : value}`);
    });
    return;
  }

  messageApi.error(getApiErrorMessage(error, fallback));
};
