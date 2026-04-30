import { z } from 'zod';

import { mongoIdSchema } from './common.schema';

const clientRefSchema = z.string().min(1).max(200).trim();

export const redeemPointsBodySchema = z.object({
  points: z.coerce.number().int().positive(),
  clientReferenceId: clientRefSchema,
  note: z.string().max(2000).optional(),
});

export const adjustPointsBodySchema = z
  .object({
    deltaPoints: z.coerce.number().int(),
    clientReferenceId: clientRefSchema,
    note: z.string().max(2000).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.deltaPoints === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'deltaPoints cannot be zero',
        path: ['deltaPoints'],
      });
    }
  });

export const earnPointsBodySchema = z
  .object({
    clientReferenceId: clientRefSchema,
    explicitPoints: z.coerce.number().int().positive().optional(),
    amountVnd: z.coerce.number().int().min(0).optional(),
    orderId: mongoIdSchema.optional(),
    paymentId: z.string().max(200).optional(),
    note: z.string().max(2000).optional(),
  })
  .refine(
    (b) => b.explicitPoints !== undefined || (b.amountVnd !== undefined && b.amountVnd > 0),
    { message: 'Provide explicitPoints or positive amountVnd' }
  );
