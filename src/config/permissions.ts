import type { Role } from '../constants/roles';

/** Permission strings (manifest for RBAC / docs). */
export const Permission = {
  USERS_READ: 'users:read',
  USERS_WRITE: 'users:write',
  USERS_CREATE_INTERNAL: 'users:create_internal',
  ROLES_ASSIGN: 'roles:assign',
  CATALOG_READ: 'catalog:read',
  CATALOG_WRITE: 'catalog:write',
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
  ],
  Manager: [
    Permission.USERS_READ,
    Permission.USERS_WRITE,
    Permission.USERS_CREATE_INTERNAL,
    Permission.CATALOG_READ,
    Permission.CATALOG_WRITE,
  ],
  Cashier: [Permission.CATALOG_READ],
  Staff: [Permission.CATALOG_READ],
  Customer: [],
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
