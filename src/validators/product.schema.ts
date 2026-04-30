import { z } from 'zod';

import { mongoIdSchema, paginationQuerySchema } from './common.schema';

const skuSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/, 'SKU must be alphanumeric with _ or -');

const barcodeSchema = z
  .string()
  .min(4)
  .max(32)
  .regex(/^[A-Za-z0-9]+$/, 'Barcode must be alphanumeric');

export const listProductQuerySchema = paginationQuerySchema
  .extend({
    q: z.string().max(200).optional(),
    categoryId: mongoIdSchema.optional(),
    brandId: mongoIdSchema.optional(),
    supplierId: mongoIdSchema.optional(),
    minPrice: z.coerce.number().int().min(0).optional(),
    maxPrice: z.coerce.number().int().min(0).optional(),
    isActive: z.coerce.boolean().optional(),
  })
  .refine(
    (d) =>
      d.minPrice === undefined ||
      d.maxPrice === undefined ||
      d.maxPrice >= d.minPrice,
    { message: 'maxPrice must be >= minPrice', path: ['maxPrice'] }
  );

export const productIdParamsSchema = z.object({
  productId: mongoIdSchema,
});

export const createProductSchema = z.object({
  sku: skuSchema,
  barcode: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : v),
    barcodeSchema.optional()
  ),
  name: z.string().min(1).max(500).trim(),
  description: z.string().max(10000).optional(),
  listPrice: z.number().int().min(0),
  categoryId: mongoIdSchema,
  brandId: mongoIdSchema.optional(),
  supplierId: mongoIdSchema.optional(),
  isActive: z.boolean().optional(),
  imageUrls: z.array(z.string().max(2048)).max(20).optional(),
  defaultReorderPoint: z.number().int().min(0).optional(),
});

export const updateProductSchema = z
  .object({
    sku: skuSchema.optional(),
    barcode: z.preprocess(
      (v) => (v === '' ? null : v),
      z.union([barcodeSchema, z.null()]).optional()
    ),
    name: z.string().min(1).max(500).trim().optional(),
    description: z.string().max(10000).optional(),
    listPrice: z.number().int().min(0).optional(),
    categoryId: mongoIdSchema.optional(),
    brandId: mongoIdSchema.optional().nullable(),
    supplierId: mongoIdSchema.optional().nullable(),
    isActive: z.boolean().optional(),
    imageUrls: z.array(z.string().max(2048)).max(20).optional(),
    defaultReorderPoint: z.number().int().min(0).nullable().optional(),
  })
  .refine((o) => Object.keys(o).length > 0, {
    message: 'At least one field required',
  });
