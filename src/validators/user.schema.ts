import { z } from 'zod';

import { ROLES } from '../constants/roles';

const roleTuple = ROLES as unknown as [string, ...string[]];

export const updateProfileSchema = z.object({
  firstName: z.string().max(100).optional(),
  lastName: z.string().max(100).optional(),
  phone: z.string().max(20).optional(),
});

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const internalRoleSchema = z.enum([
  'Admin',
  'Manager',
  'Cashier',
  'Staff',
]);

export const createInternalUserSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  role: internalRoleSchema,
  firstName: z.string().max(100).optional(),
  lastName: z.string().max(100).optional(),
  phone: z.string().max(20).optional(),
});

export const updateUserParamsSchema = z.object({
  userId: z.string().min(1).max(32),
});

export const adminUpdateUserSchema = z
  .object({
    firstName: z.string().max(100).optional(),
    lastName: z.string().max(100).optional(),
    phone: z.string().max(20).optional(),
    role: z.enum(roleTuple).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field required',
  });
