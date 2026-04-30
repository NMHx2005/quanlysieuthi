import { z } from 'zod';

import { mongoIdSchema, paginationQuerySchema } from './common.schema';

const locationCodeSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[A-Za-z0-9_-]+$/, 'Code must be alphanumeric with _ or -');

export const listLocationQuerySchema = paginationQuerySchema.extend({
  q: z.string().max(200).optional(),
  isActive: z.coerce.boolean().optional(),
});

export const locationIdParamsSchema = z.object({
  locationId: mongoIdSchema,
});

export const createLocationSchema = z.object({
  code: locationCodeSchema,
  name: z.string().min(1).max(200).trim(),
  isActive: z.boolean().optional(),
});

export const updateLocationSchema = z
  .object({
    name: z.string().min(1).max(200).trim().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((o) => Object.keys(o).length > 0, {
    message: 'At least one field required',
  });
