import { z } from 'zod';

import { mongoIdSchema, paginationQuerySchema } from './common.schema';

const clientRefSchema = z
  .string()
  .min(1)
  .max(200)
  .trim()
  .describe('Idempotency key; duplicate returns the original movement result');

const baseFields = {
  productId: mongoIdSchema,
  locationId: mongoIdSchema,
  clientReferenceId: clientRefSchema,
  note: z.string().max(2000).optional(),
};

export const applyMovementBodySchema = z
  .discriminatedUnion('movementType', [
    z.object({
      movementType: z.literal('receipt'),
      ...baseFields,
      quantity: z.coerce.number().int().positive(),
    }),
    z.object({
      movementType: z.literal('issue'),
      ...baseFields,
      quantity: z.coerce.number().int().positive(),
    }),
    z.object({
      movementType: z.literal('adjustment'),
      ...baseFields,
      deltaQty: z.coerce.number().int(),
    }),
    z.object({
      movementType: z.literal('stocktake'),
      ...baseFields,
      targetQuantity: z.coerce.number().int().min(0),
    }),
  ])
  .superRefine((val, ctx) => {
    if (val.movementType === 'adjustment' && val.deltaQty === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Adjustment delta cannot be zero',
        path: ['deltaQty'],
      });
    }
  });

export const listInventoryStockQuerySchema = paginationQuerySchema.extend({
  locationId: mongoIdSchema.optional(),
  productId: mongoIdSchema.optional(),
});

export const listInventoryMovementsQuerySchema = paginationQuerySchema.extend({
  locationId: mongoIdSchema.optional(),
  productId: mongoIdSchema.optional(),
});

export const listLowStockQuerySchema = paginationQuerySchema.extend({
  locationId: mongoIdSchema.optional(),
});
