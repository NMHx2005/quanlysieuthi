import type { Request, Response } from 'express';

import * as paymentService from '../services/payment.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';

export const listPaymentTransactions = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const q = req.query as Record<string, string | undefined>;
    const page = q.page ? Number(q.page) : 1;
    const limit = q.limit ? Number(q.limit) : 20;
    const result = await paymentService.listPaymentTransactionsPublic({
      from: q.from,
      to: q.to,
      orderNumber: q.orderNumber,
      payosReference: q.payosReference,
      mappedStatus: q.mappedStatus,
      page,
      limit,
    });
    sendSuccess(res, 200, result, 'OK');
  }
);
