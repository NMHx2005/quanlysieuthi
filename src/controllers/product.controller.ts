import type { Request, Response } from 'express';

import * as productService from '../services/product.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';

export const createProduct = asyncHandler(async (req: Request, res: Response) => {
  const product = await productService.createProduct(req.body);
  sendSuccess(res, 201, { product }, 'Product created');
});

export const getProduct = asyncHandler(async (req: Request, res: Response) => {
  const product = await productService.getProductById(req.params.productId as string);
  sendSuccess(res, 200, { product });
});

export const updateProduct = asyncHandler(async (req: Request, res: Response) => {
  const product = await productService.updateProduct(
    req.params.productId as string,
    req.body
  );
  sendSuccess(res, 200, { product }, 'Product updated');
});

export const deleteProduct = asyncHandler(async (req: Request, res: Response) => {
  await productService.deleteProduct(req.params.productId as string);
  sendSuccess(res, 200, undefined, 'Product deleted');
});

export const listProducts = asyncHandler(async (req: Request, res: Response) => {
  const q = req.query as Record<string, unknown>;
  const result = await productService.listProducts({
    page: q.page as number,
    limit: q.limit as number,
    q: q.q as string | undefined,
    categoryId: q.categoryId as string | undefined,
    brandId: q.brandId as string | undefined,
    supplierId: q.supplierId as string | undefined,
    minPrice: q.minPrice as number | undefined,
    maxPrice: q.maxPrice as number | undefined,
    isActive:
      q.isActive === undefined ? undefined : Boolean(q.isActive),
  });
  sendSuccess(res, 200, result);
});
