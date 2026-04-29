import { z } from 'zod';

import { mongoIdSchema, paginationQuerySchema } from './common.schema';

export const listBrandQuerySchema = paginationQuerySchema.extend({
  q: z.string().max(200).optional(),
  isActive: z.coerce.boolean().optional(),
});

export const brandIdParamsSchema = z.object({
  brandId: mongoIdSchema,
});

export const createBrandSchema = z.object({
  name: z.string().min(1).max(200).trim(),
  slug: z.string().max(200).trim().optional(),
  description: z.string().max(5000).optional(),
  isActive: z.boolean().optional(),
});

export const updateBrandSchema = createBrandSchema.partial().refine(
  (o) => Object.keys(o).length > 0,
  { message: 'At least one field required' }
);
