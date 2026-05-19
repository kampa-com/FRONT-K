export const PURCHASE_STATUS_LABELS = {
  draft: 'Черновик',
  confirmed: 'Подтверждена',
  assigned: 'Назначен водитель',
  in_transit: 'В пути',
  arrived: 'Прибыла на склад',
  received: 'Принята',
  cancelled: 'Отменена',
};

export const getPurchaseStatusLabel = (status) => PURCHASE_STATUS_LABELS[status] || status || '-';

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
