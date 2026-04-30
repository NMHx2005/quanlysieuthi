import type { Request, Response } from 'express';

import * as inventoryService from '../services/inventory.service';
import type { ApplyMovementPayload } from '../services/inventory.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';

export const postMovement = asyncHandler(async (req: Request, res: Response) => {
  const result = await inventoryService.applyMovement({
    ...(req.body as ApplyMovementPayload),
    performedByUserId: req.user?.id ?? null,
  } as ApplyMovementPayload);
  sendSuccess(res, 200, result, 'Movement applied');
});

export const listStock = asyncHandler(async (req: Request, res: Response) => {
  const q = req.query as Record<string, unknown>;
  const result = await inventoryService.listStock({
    page: q.page as number,
    limit: q.limit as number,
    locationId: q.locationId as string | undefined,
    productId: q.productId as string | undefined,
  });
  sendSuccess(res, 200, result);
});

export const listMovements = asyncHandler(async (req: Request, res: Response) => {
  const q = req.query as Record<string, unknown>;
  const result = await inventoryService.listMovements({
    page: q.page as number,
    limit: q.limit as number,
    locationId: q.locationId as string | undefined,
    productId: q.productId as string | undefined,
  });
  sendSuccess(res, 200, result);
});

export const listLowStock = asyncHandler(async (req: Request, res: Response) => {
  const q = req.query as Record<string, unknown>;
  const result = await inventoryService.listLowStock({
    page: q.page as number,
    limit: q.limit as number,
    locationId: q.locationId as string | undefined,
  });
  sendSuccess(res, 200, result);
});
