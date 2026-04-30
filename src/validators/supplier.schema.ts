import { z } from 'zod';

import { mongoIdSchema, paginationQuerySchema } from './common.schema';

export const listSupplierQuerySchema = paginationQuerySchema.extend({
  q: z.string().max(200).optional(),
  status: z.enum(['active', 'inactive']).optional(),
});

export const supplierIdParamsSchema = z.object({
  supplierId: mongoIdSchema,
});

export const createSupplierSchema = z.object({
  code: z.string().min(1).max(50).trim(),
  name: z.string().min(1).max(300).trim(),
  contactName: z.string().max(200).optional(),
  phone: z.string().max(30).optional(),
  email: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : v),
    z.string().email().max(255).optional()
  ),
  address: z.string().max(500).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  notes: z.string().max(5000).optional(),
});

export const updateSupplierSchema = createSupplierSchema.partial().refine(
  (o) => Object.keys(o).length > 0,
  { message: 'At least one field required' }
);
