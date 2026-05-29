import { ROLES } from '@/constants';

export const ADMIN_PURCHASE_ROLES = [ROLES.MANAGER, ROLES.COMPANY_ADMIN, ROLES.SUPER_ADMIN];
export const REQUEST_PURCHASE_ROLES = [
  ...ADMIN_PURCHASE_ROLES,
  ROLES.WAREHOUSE_WORKER,
  ROLES.WAREHOUSE_KEEPER,
];

export const isAdminPurchaseRole = (role) => ADMIN_PURCHASE_ROLES.includes(role);
export const canCreatePurchaseRequest = (role) => REQUEST_PURCHASE_ROLES.includes(role);
