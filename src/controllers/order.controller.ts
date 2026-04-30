import type { Request, Response } from 'express';

import * as orderService from '../services/order.service';
import * as paymentService from '../services/payment.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';

function headerIdempotency(req: Request): string | null {
  if (req.idempotencyKey?.trim()) {
    return req.idempotencyKey.trim();
  }
  const v = req.headers['idempotency-key'];
  if (typeof v === 'string' && v.trim()) {
    return v.trim();
  }
  return null;
}

export const previewOrder = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as { locationId: string; lines: { productId: string; quantity: number }[] };
  const result = await orderService.previewCart({ lines: body.lines });
  sendSuccess(res, 200, {
    locationId: body.locationId,
    ...result,
  });
});

export const createOrder = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as {
    locationId: string;
    channel: 'pos' | 'online';
    customerId?: string;
    lines: { productId: string; quantity: number }[];
  };
  const order = await orderService.createDraftOrder({
    ...body,
    idempotencyKey: headerIdempotency(req),
  });
  sendSuccess(res, 201, { order }, 'Order created');
});

export const getOrder = asyncHandler(async (req: Request, res: Response) => {
  const order = await orderService.getOrderById(req.params.orderId as string);
  sendSuccess(res, 200, { order });
});

export const checkoutOrder = asyncHandler(async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as {
    checkoutIdempotencyKey?: string;
  };
  const order = await orderService.checkoutOrder({
    orderId: req.params.orderId as string,
    checkoutIdempotencyKey:
      body.checkoutIdempotencyKey ?? headerIdempotency(req) ?? null,
    performedByUserId: req.user?.id ?? null,
  });
  sendSuccess(res, 200, { order }, 'Checkout complete');
});

export const markPaid = asyncHandler(async (req: Request, res: Response) => {
  const order = await orderService.markOrderPaid({
    orderId: req.params.orderId as string,
    performedByUserId: req.user?.id ?? null,
  });
  sendSuccess(res, 200, { order }, 'Order marked paid');
});

export const createPayosPayment = asyncHandler(
  async (req: Request, res: Response) => {
    const payment = await paymentService.createPayosPaymentForOrder(
      req.params.orderId as string
    );
    sendSuccess(res, 200, { payment }, 'PayOS payment link created');
  }
);
