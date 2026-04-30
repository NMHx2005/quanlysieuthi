import { z } from 'zod';

import { mongoIdSchema, paginationQuerySchema } from './common.schema';

export const categoryIdParamsSchema = z.object({
  categoryId: mongoIdSchema,
});

export const listCategoryQuerySchema = paginationQuerySchema.extend({
  q: z.string().max(200).optional(),
  isActive: z.coerce.boolean().optional(),
  parentId: z.string().optional(),
});

export const createCategorySchema = z.object({
  name: z.string().min(1).max(200).trim(),
  slug: z.string().max(200).trim().optional(),
  parentId: mongoIdSchema.optional().nullable(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

export const updateCategorySchema = z
  .object({
    name: z.string().min(1).max(200).trim().optional(),
    slug: z.string().max(200).trim().optional(),
    parentId: mongoIdSchema.optional().nullable(),
    sortOrder: z.number().int().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((o) => Object.keys(o).length > 0, {
    message: 'At least one field required',
  });
