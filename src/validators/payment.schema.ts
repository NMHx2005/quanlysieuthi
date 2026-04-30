import { z } from 'zod';

import { paginationQuerySchema } from './common.schema';

export const listPaymentTransactionsQuerySchema = paginationQuerySchema.extend({
  from: z.string().optional(),
  to: z.string().optional(),
  orderNumber: z.string().trim().min(1).optional(),
  payosReference: z.string().trim().min(1).optional(),
  mappedStatus: z.enum(['paid', 'failed', 'ignored']).optional(),
});
