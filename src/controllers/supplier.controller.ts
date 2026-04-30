import type { Request, Response } from 'express';

import * as supplierService from '../services/supplier.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';

export const createSupplier = asyncHandler(async (req: Request, res: Response) => {
  const supplier = await supplierService.createSupplier(req.body);
  sendSuccess(res, 201, { supplier }, 'Supplier created');
});

export const getSupplier = asyncHandler(async (req: Request, res: Response) => {
  const supplier = await supplierService.getSupplierById(
    req.params.supplierId as string
  );
  sendSuccess(res, 200, { supplier });
});

export const updateSupplier = asyncHandler(async (req: Request, res: Response) => {
  const supplier = await supplierService.updateSupplier(
    req.params.supplierId as string,
    req.body
  );
  sendSuccess(res, 200, { supplier }, 'Supplier updated');
});

export const deleteSupplier = asyncHandler(async (req: Request, res: Response) => {
  await supplierService.deleteSupplier(req.params.supplierId as string);
  sendSuccess(res, 200, undefined, 'Supplier deleted');
});

export const listSuppliers = asyncHandler(async (req: Request, res: Response) => {
  const q = req.query as Record<string, unknown>;
  const result = await supplierService.listSuppliers({
    page: q.page as number,
    limit: q.limit as number,
    q: q.q as string | undefined,
    status: q.status as 'active' | 'inactive' | undefined,
  });
  sendSuccess(res, 200, result);
});
