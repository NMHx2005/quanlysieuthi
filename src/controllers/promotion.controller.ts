import type { Request, Response } from 'express';

import * as promotionService from '../services/promotion.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';

export const listPromotions = asyncHandler(async (req: Request, res: Response) => {
  const q = req.query as Record<string, unknown>;
  const result = await promotionService.listPromotions({
    page: q.page as number,
    limit: q.limit as number,
    q: q.q as string | undefined,
    isActive: q.isActive === undefined ? undefined : Boolean(q.isActive),
  });
  sendSuccess(res, 200, result);
});

export const getPromotion = asyncHandler(async (req: Request, res: Response) => {
  const promotion = await promotionService.getPromotionById(
    req.params.promotionId as string
  );
  sendSuccess(res, 200, { promotion });
});

export const createPromotion = asyncHandler(async (req: Request, res: Response) => {
  const promotion = await promotionService.createPromotion(req.body);
  sendSuccess(res, 201, { promotion }, 'Promotion created');
});

export const updatePromotion = asyncHandler(async (req: Request, res: Response) => {
  const promotion = await promotionService.updatePromotion(
    req.params.promotionId as string,
    req.body
  );
  sendSuccess(res, 200, { promotion }, 'Promotion updated');
});

export const deletePromotion = asyncHandler(async (req: Request, res: Response) => {
  await promotionService.deletePromotion(req.params.promotionId as string);
  sendSuccess(res, 200, undefined, 'Promotion deleted');
});
