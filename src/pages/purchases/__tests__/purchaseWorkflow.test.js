import { describe, expect, it } from 'vitest';
import {
  FINAL_PURCHASE_STATUSES,
  PURCHASE_SET_STATUS_OPTIONS,
  getPurchaseDeliveryDriverName,
  getPurchaseStatusClass,
  getPurchaseStatusLabel,
  getPurchaseSupplierName,
  getPurchaseWarehouseName,
} from '../purchaseWorkflow';
import { canCreatePurchaseRequest, isAdminPurchaseRole } from '../purchaseWorkflowPermissions';

describe('Закупки — статусы и роли', () => {
  it('переводит статусы на русский', () => {
    expect(getPurchaseStatusLabel('in_transit')).toBe('В пути');
    expect(getPurchaseStatusLabel('completed')).toBe('Завершена');
    // Неизвестный статус показываем как есть, а не пустым
    expect(getPurchaseStatusLabel('weird')).toBe('weird');
    expect(getPurchaseStatusLabel(undefined)).toBe('-');
  });

  it('в ручной смене статуса нет финальных состояний', () => {
    const values = PURCHASE_SET_STATUS_OPTIONS.map((option) => option.value);

    expect(values).toContain('confirmed');
    FINAL_PURCHASE_STATUSES.forEach((status) => expect(values).not.toContain(status));
    expect(PURCHASE_SET_STATUS_OPTIONS.every((option) => option.label)).toBe(true);
  });

  it('подбирает класс бейджа под статус', () => {
    const styles = { statusDraft: 'draft', statusCompleted: 'done', statusCancelled: 'cancel' };

    expect(getPurchaseStatusClass(styles, 'draft')).toBe('draft');
    expect(getPurchaseStatusClass(styles, 'received')).toBe('done');
    expect(getPurchaseStatusClass(styles, 'cancelled')).toBe('cancel');
    expect(getPurchaseStatusClass(styles, 'unknown')).toBe('');
  });

  it('достаёт названия из плоских и вложенных полей', () => {
    expect(getPurchaseSupplierName({ supplier: { name: 'ОсОО' } })).toBe('ОсОО');
    expect(getPurchaseSupplierName({ supplier_name: 'Прямое' })).toBe('Прямое');
    expect(getPurchaseWarehouseName({})).toBe('-');
    expect(getPurchaseDeliveryDriverName({ supplier_driver_name: 'Азамат' })).toBe('Азамат');
  });

  it('права на закупки: админы и складские', () => {
    expect(isAdminPurchaseRole('manager')).toBe(true);
    expect(isAdminPurchaseRole('warehouse_worker')).toBe(false);
    expect(canCreatePurchaseRequest('warehouse_keeper')).toBe(true);
    expect(canCreatePurchaseRequest('cashier')).toBe(false);
    expect(canCreatePurchaseRequest(undefined)).toBe(false);
  });
});
