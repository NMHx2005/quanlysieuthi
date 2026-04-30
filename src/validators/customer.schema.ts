import { z } from 'zod';

import { mongoIdSchema, paginationQuerySchema } from './common.schema';

export const listCustomerQuerySchema = paginationQuerySchema.extend({
  q: z.string().max(200).optional(),
});

export const customerIdParamsSchema = z.object({
  customerId: mongoIdSchema,
});

export const createCustomerSchema = z.object({
  email: z.string().email().max(200).optional(),
  phone: z.string().min(4).max(20).optional(),
  firstName: z.string().max(100).trim().optional(),
  lastName: z.string().max(100).trim().optional(),
  userId: mongoIdSchema.optional(),
});

export const updateCustomerSchema = z
  .object({
    email: z.string().email().max(200).nullable().optional(),
    phone: z.string().min(4).max(20).nullable().optional(),
    firstName: z.string().max(100).trim().optional(),
    lastName: z.string().max(100).trim().optional(),
    userId: mongoIdSchema.nullable().optional(),
  })
  .refine((o) => Object.keys(o).length > 0, {
    message: 'At least one field required',
  });

export const listLedgerQuerySchema = paginationQuerySchema;
