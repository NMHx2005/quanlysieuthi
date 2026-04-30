import { z } from 'zod';

import { mongoIdSchema, paginationQuerySchema } from './common.schema';

const tierCodeSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[A-Za-z0-9_-]+$/);

export const listMembershipTierQuerySchema = paginationQuerySchema;

export const tierIdParamsSchema = z.object({
  tierId: mongoIdSchema,
});

export const createMembershipTierSchema = z.object({
  code: tierCodeSchema,
  name: z.string().min(1).max(200).trim(),
  sortOrder: z.coerce.number().int().min(0),
  minLifetimeSpendVnd: z.coerce.number().int().min(0),
  minLifetimePoints: z.coerce.number().int().min(0),
  earnPointsPer1000Vnd: z.coerce.number().int().min(0),
  maxEarnPointsPerOrder: z.coerce.number().int().min(0).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const updateMembershipTierSchema = z
  .object({
    name: z.string().min(1).max(200).trim().optional(),
    sortOrder: z.coerce.number().int().min(0).optional(),
    minLifetimeSpendVnd: z.coerce.number().int().min(0).optional(),
    minLifetimePoints: z.coerce.number().int().min(0).optional(),
    earnPointsPer1000Vnd: z.coerce.number().int().min(0).optional(),
    maxEarnPointsPerOrder: z.coerce.number().int().min(0).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((o) => Object.keys(o).length > 0, {
    message: 'At least one field required',
  });
