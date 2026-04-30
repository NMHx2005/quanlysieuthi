import type { NextFunction, Request, Response } from 'express';

import * as orderRepo from '../repositories/order.repository';
import * as orderService from '../services/order.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';

/**
 * Idempotent replay for POST /orders: same Idempotency-Key returns existing order
 * **before** body validation (retries may send an empty body).
 */
export const resumeOrderCreateIfIdempotent = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const key =
      req.idempotencyKey ??
      (typeof req.headers['idempotency-key'] === 'string'
        ? req.headers['idempotency-key'].trim()
        : '');
    if (!key) {
      next();
      return;
    }
    const existing = await orderRepo.findOrderByIdempotencyKey(key);
    if (existing) {
      const order = await orderService.getOrderById(String(existing._id));
      sendSuccess(res, 200, { order });
      return;
    }
    next();
  }
);
