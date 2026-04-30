import type { Request, Response } from 'express';

import * as membershipTierService from '../services/membershipTier.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';

export const listTiers = asyncHandler(async (req: Request, res: Response) => {
  const q = req.query as Record<string, unknown>;
  const result = await membershipTierService.listTiersPublic({
    page: q.page as number,
    limit: q.limit as number,
  });
  sendSuccess(res, 200, result);
});

export const createTier = asyncHandler(async (req: Request, res: Response) => {
  const tier = await membershipTierService.createTier(req.body);
  sendSuccess(res, 201, { tier }, 'Tier created');
});

export const updateTier = asyncHandler(async (req: Request, res: Response) => {
  const tier = await membershipTierService.updateTier(
    req.params.tierId as string,
    req.body
  );
  sendSuccess(res, 200, { tier }, 'Tier updated');
});
