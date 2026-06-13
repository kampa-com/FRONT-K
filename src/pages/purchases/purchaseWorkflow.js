export const PURCHASE_STATUS_LABELS = {
  draft: 'Черновик',
  confirmed: 'Подтверждена',
  assigned: 'Назначен водителю',
  in_transit: 'В пути',
  arrived: 'Прибыла на склад',
  received: 'Принята',
  completed: 'Завершена',
  cancelled: 'Отменена',
};

export const getPurchaseStatusLabel = (status) => PURCHASE_STATUS_LABELS[status] || status || '-';

export const PURCHASE_SET_STATUS_OPTIONS = [
  'draft',
  'confirmed',
  'assigned',
  'in_transit',
  'arrived',
  'received',
].map((value) => ({ value, label: PURCHASE_STATUS_LABELS[value] }));

export const FINAL_PURCHASE_STATUSES = ['completed', 'cancelled'];

export const getPurchaseStatusClass = (styles, status) => {
  switch (status) {
    case 'draft':
      return styles.statusDraft;
    case 'confirmed':
      return styles.statusConfirmed;
    case 'assigned':
      return styles.statusAssigned;
    case 'in_transit':
      return styles.statusTransit;
    case 'arrived':
      return styles.statusArrived;
    case 'received':
    case 'completed':
      return styles.statusCompleted;
    case 'cancelled':
      return styles.statusCancelled;
    default:
      return '';
  }
};

export const toList = (data) => (Array.isArray(data) ? data : data?.results || []);

export const getPurchaseSupplierName = (purchase) =>
  purchase.supplier_name || purchase.supplier?.name || '-';

export const getPurchaseWarehouseName = (purchase) =>
  purchase.warehouse_name || purchase.warehouse?.name || '-';

export const getPurchaseDeliveryDriverName = (purchase) =>
  purchase.delivery_driver_name ||
  purchase.assigned_driver_name ||
  purchase.supplier_driver_name ||
  '-';
