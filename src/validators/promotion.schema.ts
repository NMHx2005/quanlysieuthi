import { z } from 'zod';

import { mongoIdSchema, paginationQuerySchema } from './common.schema';

export const listPromotionQuerySchema = paginationQuerySchema.extend({
  q: z.string().max(200).optional(),
  isActive: z.coerce.boolean().optional(),
});

export const promotionIdParamsSchema = z.object({
  promotionId: mongoIdSchema,
});

export const createPromotionSchema = z.object({
  code: z.string().min(1).max(64).trim(),
  name: z.string().min(1).max(200).trim(),
  scope: z.enum(['product', 'category']),
  targetId: mongoIdSchema,
  percentOff: z.coerce.number().int().min(0).max(100),
  priority: z.coerce.number().int().optional(),
  stackable: z.boolean().optional(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  isActive: z.boolean().optional(),
});

export const updatePromotionSchema = z
  .object({
    name: z.string().min(1).max(200).trim().optional(),
    percentOff: z.coerce.number().int().min(0).max(100).optional(),
    priority: z.coerce.number().int().optional(),
    stackable: z.boolean().optional(),
    startsAt: z.string().datetime().optional(),
    endsAt: z.string().datetime().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((o) => Object.keys(o).length > 0, {
    message: 'At least one field required',
  });
