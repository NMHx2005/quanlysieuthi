export const ROLES = [
  'Admin',
  'Manager',
  'Cashier',
  'Staff',
  'Customer',
] as const;

export type Role = (typeof ROLES)[number];

export const USER_TYPES = ['internal', 'customer'] as const;
export type UserType = (typeof USER_TYPES)[number];
