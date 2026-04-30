import type { Request, Response } from 'express';

import { AppError } from '../middlewares/errorHandler';
import * as customerService from '../services/customer.service';
import * as loyaltyService from '../services/loyalty.service';
import { asyncHandler } from '../utils/asyncHandler';
import { assertOwnCustomerOrStaff } from '../utils/customerAccess';
import { sendSuccess } from '../utils/response';

export const getMyCustomer = asyncHandler(async (req: Request, res: Response) => {
  if (req.user?.role !== 'Customer') {
    throw new AppError(403, 'Only customer app role may use this endpoint');
  }
  const customer = await customerService.getCustomerByUserIdForMe(req.user.id);
  sendSuccess(res, 200, { customer });
});

export const listCustomers = asyncHandler(async (req: Request, res: Response) => {
  const q = req.query as Record<string, unknown>;
  const result = await customerService.listCustomers({
    page: q.page as number,
    limit: q.limit as number,
    q: q.q as string | undefined,
  });
  sendSuccess(res, 200, result);
});

export const createCustomer = asyncHandler(async (req: Request, res: Response) => {
  const customer = await customerService.createCustomer(req.body);
  sendSuccess(res, 201, { customer }, 'Customer created');
});

export const getCustomer = asyncHandler(async (req: Request, res: Response) => {
  await assertOwnCustomerOrStaff(req, req.params.customerId as string);
  const customer = await customerService.getCustomerById(req.params.customerId as string);
  sendSuccess(res, 200, { customer });
});

export const updateCustomer = asyncHandler(async (req: Request, res: Response) => {
  const customer = await customerService.updateCustomer(
    req.params.customerId as string,
    req.body
  );
  sendSuccess(res, 200, { customer }, 'Customer updated');
});

export const deleteCustomer = asyncHandler(async (req: Request, res: Response) => {
  await customerService.deleteCustomer(req.params.customerId as string);
  sendSuccess(res, 200, undefined, 'Customer deleted');
});

export const getLoyaltySummary = asyncHandler(async (req: Request, res: Response) => {
  const customerId = req.params.customerId as string;
  await assertOwnCustomerOrStaff(req, customerId);
  const summary = await loyaltyService.getLoyaltySummary(customerId);
  sendSuccess(res, 200, summary);
});

export const listLoyaltyLedger = asyncHandler(async (req: Request, res: Response) => {
  const customerId = req.params.customerId as string;
  await assertOwnCustomerOrStaff(req, customerId);
  const q = req.query as Record<string, unknown>;
  const result = await loyaltyService.listLedgerForCustomer({
    customerId,
    page: q.page as number,
    limit: q.limit as number,
  });
  sendSuccess(res, 200, result);
});

export const postRedeemPoints = asyncHandler(async (req: Request, res: Response) => {
  const customerId = req.params.customerId as string;
  await assertOwnCustomerOrStaff(req, customerId);
  const body = req.body as {
    points: number;
    clientReferenceId: string;
    note?: string;
  };
  const result = await loyaltyService.redeemPoints({
    customerId,
    points: body.points,
    clientReferenceId: body.clientReferenceId,
    note: body.note,
    performedByUserId: req.user?.id ?? null,
  });
  sendSuccess(res, 200, result, 'Points redeemed');
});

export const postEarnPoints = asyncHandler(async (req: Request, res: Response) => {
  const customerId = req.params.customerId as string;
  const body = req.body as {
    clientReferenceId: string;
    explicitPoints?: number;
    amountVnd?: number;
    orderId?: string;
    paymentId?: string;
    note?: string;
  };
  const result = await loyaltyService.earnPoints({
    customerId,
    clientReferenceId: body.clientReferenceId,
    explicitPoints: body.explicitPoints,
    amountVnd: body.amountVnd,
    orderId: body.orderId,
    paymentId: body.paymentId,
    note: body.note,
    performedByUserId: req.user?.id ?? null,
  });
  sendSuccess(res, 200, result, 'Points awarded');
});

export const postAdjustPoints = asyncHandler(async (req: Request, res: Response) => {
  const customerId = req.params.customerId as string;
  const body = req.body as {
    deltaPoints: number;
    clientReferenceId: string;
    note?: string;
  };
  const result = await loyaltyService.adjustPoints({
    customerId,
    deltaPoints: body.deltaPoints,
    clientReferenceId: body.clientReferenceId,
    note: body.note,
    performedByUserId: req.user?.id ?? null,
  });
  sendSuccess(res, 200, result, 'Points adjusted');
});
