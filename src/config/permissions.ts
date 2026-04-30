import type { Role } from '../constants/roles';

/** Permission strings (manifest for RBAC / docs). */
export const Permission = {
  USERS_READ: 'users:read',
  USERS_WRITE: 'users:write',
  USERS_CREATE_INTERNAL: 'users:create_internal',
  ROLES_ASSIGN: 'roles:assign',
  CATALOG_READ: 'catalog:read',
  CATALOG_WRITE: 'catalog:write',
  INVENTORY_READ: 'inventory:read',
  INVENTORY_WRITE: 'inventory:write',
  CUSTOMERS_READ: 'customers:read',
  CUSTOMERS_WRITE: 'customers:write',
  LOYALTY_READ: 'loyalty:read',
  LOYALTY_WRITE: 'loyalty:write',
  PROMOTIONS_READ: 'promotions:read',
  PROMOTIONS_WRITE: 'promotions:write',
  ORDERS_READ: 'orders:read',
  ORDERS_WRITE: 'orders:write',
  PAYMENTS_READ: 'payments:read',
  /** Customer advisor chat — server reads catalog internally (no CATALOG_READ on REST for Customer). */
  AI_ADVISOR_USE: 'ai:advisor_use',
} as const;

export type PermissionString = (typeof Permission)[keyof typeof Permission];

/**
 * Maps each role to allowed permissions. Admin has full access via code checks where needed.
 */
export const rolePermissions: Record<Role, readonly PermissionString[]> = {
  Admin: [
    Permission.USERS_READ,
    Permission.USERS_WRITE,
    Permission.USERS_CREATE_INTERNAL,
    Permission.ROLES_ASSIGN,
    Permission.CATALOG_READ,
    Permission.CATALOG_WRITE,
    Permission.INVENTORY_READ,
    Permission.INVENTORY_WRITE,
    Permission.CUSTOMERS_READ,
    Permission.CUSTOMERS_WRITE,
    Permission.LOYALTY_READ,
    Permission.LOYALTY_WRITE,
    Permission.PROMOTIONS_READ,
    Permission.PROMOTIONS_WRITE,
    Permission.ORDERS_READ,
    Permission.ORDERS_WRITE,
    Permission.PAYMENTS_READ,
    Permission.AI_ADVISOR_USE,
  ],
  Manager: [
    Permission.USERS_READ,
    Permission.USERS_WRITE,
    Permission.USERS_CREATE_INTERNAL,
    Permission.CATALOG_READ,
    Permission.CATALOG_WRITE,
    Permission.INVENTORY_READ,
    Permission.INVENTORY_WRITE,
    Permission.CUSTOMERS_READ,
    Permission.CUSTOMERS_WRITE,
    Permission.LOYALTY_READ,
    Permission.LOYALTY_WRITE,
    Permission.PROMOTIONS_READ,
    Permission.PROMOTIONS_WRITE,
    Permission.ORDERS_READ,
    Permission.ORDERS_WRITE,
    Permission.PAYMENTS_READ,
    Permission.AI_ADVISOR_USE,
  ],
  Cashier: [
    Permission.CATALOG_READ,
    Permission.INVENTORY_READ,
    Permission.CUSTOMERS_READ,
    Permission.LOYALTY_READ,
    Permission.PROMOTIONS_READ,
    Permission.ORDERS_READ,
    Permission.ORDERS_WRITE,
    Permission.AI_ADVISOR_USE,
  ],
  Staff: [
    Permission.CATALOG_READ,
    Permission.INVENTORY_READ,
    Permission.INVENTORY_WRITE,
    Permission.CUSTOMERS_READ,
    Permission.LOYALTY_READ,
    Permission.PROMOTIONS_READ,
    Permission.ORDERS_READ,
    Permission.ORDERS_WRITE,
    Permission.AI_ADVISOR_USE,
  ],
  /** App customer: own profile via `/customers/me` and ownership checks in controllers. */
  Customer: [Permission.LOYALTY_READ, Permission.AI_ADVISOR_USE],
};

export function permissionsForRole(role: Role): string[] {
  return [...rolePermissions[role]];
}

export function roleHasPermission(
  role: Role,
  permission: PermissionString
): boolean {
  return rolePermissions[role].includes(permission);
}

/** Who may create / assign this role for internal users (Phase 1 rules). */
export function canAssignRole(actor: Role, target: Role): boolean {
  if (actor === 'Admin') {
    return true;
  }
  if (actor === 'Manager') {
    return target === 'Staff' || target === 'Cashier';
  }
  return false;
}
