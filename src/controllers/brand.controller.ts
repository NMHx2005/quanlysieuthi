import type { Request, Response } from 'express';

import * as brandService from '../services/brand.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';

export const createBrand = asyncHandler(async (req: Request, res: Response) => {
  const brand = await brandService.createBrand(req.body);
  sendSuccess(res, 201, { brand }, 'Brand created');
});

export const getBrand = asyncHandler(async (req: Request, res: Response) => {
  const brand = await brandService.getBrandById(req.params.brandId as string);
  sendSuccess(res, 200, { brand });
});

export const updateBrand = asyncHandler(async (req: Request, res: Response) => {
  const brand = await brandService.updateBrand(
    req.params.brandId as string,
    req.body
  );
  sendSuccess(res, 200, { brand }, 'Brand updated');
});

export const deleteBrand = asyncHandler(async (req: Request, res: Response) => {
  await brandService.deleteBrand(req.params.brandId as string);
  sendSuccess(res, 200, undefined, 'Brand deleted');
});

export const listBrands = asyncHandler(async (req: Request, res: Response) => {
  const q = req.query as Record<string, unknown>;
  const result = await brandService.listBrands({
    page: q.page as number,
    limit: q.limit as number,
    q: q.q as string | undefined,
    isActive:
      q.isActive === undefined ? undefined : Boolean(q.isActive),
  });
  sendSuccess(res, 200, result);
});
