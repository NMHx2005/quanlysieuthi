import { z } from 'zod';

import { mongoIdSchema, paginationQuerySchema } from './common.schema';

const orderLineInputSchema = z.object({
  productId: mongoIdSchema,
  quantity: z.coerce.number().int().min(1),
});

export const orderPreviewBodySchema = z.object({
  locationId: mongoIdSchema,
  lines: z.array(orderLineInputSchema).min(1),
});

export const createOrderBodySchema = z.object({
  locationId: mongoIdSchema,
  channel: z.enum(['pos', 'online']),
  customerId: mongoIdSchema.optional(),
  lines: z.array(orderLineInputSchema).min(1),
});

export const orderIdParamsSchema = z.object({
  orderId: mongoIdSchema,
});

export const listOrderQuerySchema = paginationQuerySchema;

export const checkoutBodySchema = z.object({
  checkoutIdempotencyKey: z.string().min(1).max(200).optional(),
});
