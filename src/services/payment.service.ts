import { env } from '../config/env';
import * as orderRepo from '../repositories/order.repository';
import * as orderLineRepo from '../repositories/orderLine.repository';
import * as intentRepo from '../repositories/payOSPaymentIntent.repository';
import * as txnRepo from '../repositories/paymentTransaction.repository';
import {
  isPayosCredentialsConfigured,
  isPayosRedirectUrlsConfigured,
  createPaymentLink,
  verifyPaymentWebhookData,
} from '../payments/payos.client';
import { nextPayosOrderCode } from '../models/PayOSOrderCodeCounter.model';
import { AppError } from '../middlewares/errorHandler';
import * as orderService from './order.service';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';
import { logger } from '../utils/logger';
import type { PaymentTransactionMappedStatus } from '../models/PaymentTransaction.model';

/** PayOS inner `data.code` for successful payment webhook (see PayOS API docs). */
export const PAYOS_INNER_SUCCESS_CODE = '00';

/** PayOS v2 `payment-requests`: `description` max 25 ký tự (lỗi: "Mô tả tối đa 25 kí tự"). Cùng ý mẫu C#: slice về 25. */
const PAYOS_PAYMENT_DESCRIPTION_MAX_LEN = 25;

function buildPayosPaymentDescription(orderNumber: string): string {
  const compact = orderNumber.replace(/\s/g, '');
  let description = `Thanh toan don ${compact}`;
  if (description.length > PAYOS_PAYMENT_DESCRIPTION_MAX_LEN) {
    description = description.slice(0, PAYOS_PAYMENT_DESCRIPTION_MAX_LEN);
  }
  return description;
}

/** Winston JSON often drops `Error` fields → log explicit parts for PayOS / Axios failures. */
function payosCreateLinkFailureDetails(err: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (err instanceof Error) {
    out.errorMessage = err.message;
    const code = (err as Error & { code?: string }).code;
    if (code !== undefined && code !== '') {
      out.payosCode = code;
    }
  } else {
    out.errorMessage = String(err);
  }
  if (err && typeof err === 'object' && 'response' in err) {
    const r = (err as { response?: { status?: number; data?: unknown } }).response;
    if (r) {
      out.httpStatus = r.status;
      out.responseBody = r.data;
    }
  }
  return out;
}

export type CreatePayosPaymentResult = {
  checkoutUrl: string;
  qrCode: string;
  orderCode: number;
  paymentLinkId: string;
  amount: number;
  expiredAt?: number;
};

export async function createPayosPaymentForOrder(
  orderId: string
): Promise<CreatePayosPaymentResult> {
  if (!isPayosCredentialsConfigured() || !isPayosRedirectUrlsConfigured()) {
    throw new AppError(503, 'PayOS payment is not fully configured', true, {
      code: 'PAYOS_NOT_CONFIGURED',
    });
  }

  const order = await orderRepo.findOrderById(orderId);
  if (!order) {
    throw new AppError(404, 'Order not found');
  }
  if (order.channel !== 'online') {
    throw new AppError(
      409,
      'PayOS payment is only available for online orders',
      true,
      { code: 'ORDER_CHANNEL_NOT_ONLINE' }
    );
  }
  if (order.status !== 'confirmed') {
    throw new AppError(
      409,
      'Order must be confirmed before creating a payment link',
      true,
      { code: 'INVALID_ORDER_STATE' }
    );
  }

  const payosOrderCode = await nextPayosOrderCode();
  const lines = await orderLineRepo.listLinesByOrderId(orderId);
  const items =
    lines.length > 0
      ? lines.map((l) => {
          const qty = l.quantity;
          const lineTotal =
            l.lineTotal != null && l.lineTotal > 0
              ? l.lineTotal
              : (l.unitPriceSnapshot ?? 0) * qty;
          const price = qty > 0 ? Math.round(lineTotal / qty) : lineTotal;
          return {
            name: (l.productNameSnapshot ?? 'Item').slice(0, 200),
            quantity: qty,
            price,
          };
        })
      : undefined;

  await intentRepo.createIntent({
    orderId,
    payosOrderCode,
    amountVnd: order.grandTotal,
    status: 'pending',
  });

  let linkRes: Awaited<ReturnType<typeof createPaymentLink>>;
  try {
    linkRes = await createPaymentLink({
      orderCode: payosOrderCode,
      amount: order.grandTotal,
      description: buildPayosPaymentDescription(order.orderNumber),
      cancelUrl: env.PAYOS_CANCEL_URL,
      returnUrl: env.PAYOS_RETURN_URL,
      items,
    });
  } catch (err) {
    logger.error('PayOS createPaymentLink failed', {
      orderId,
      ...payosCreateLinkFailureDetails(err),
      err,
    });
    throw new AppError(502, 'PayOS could not create payment link', true, {
      code: 'PAYOS_UPSTREAM_ERROR',
    });
  }

  await intentRepo.updateIntentByOrderCode(payosOrderCode, {
    paymentLinkId: linkRes.paymentLinkId,
    checkoutUrl: linkRes.checkoutUrl,
  });

  return {
    checkoutUrl: linkRes.checkoutUrl,
    qrCode: linkRes.qrCode,
    orderCode: linkRes.orderCode,
    paymentLinkId: linkRes.paymentLinkId,
    amount: linkRes.amount,
    expiredAt: linkRes.expiredAt,
  };
}

function buildRawPayloadMin(data: {
  orderCode: number;
  amount: number;
  code: string;
  desc: string;
  reference: string;
  paymentLinkId: string;
  transactionDateTime: string;
  currency: string;
}): Record<string, unknown> {
  return {
    orderCode: data.orderCode,
    amount: data.amount,
    code: data.code,
    desc: data.desc,
    reference: data.reference,
    paymentLinkId: data.paymentLinkId,
    transactionDateTime: data.transactionDateTime,
    currency: data.currency,
  };
}

export type PayosWebhookHandleResult = {
  status: number;
  duplicate?: boolean;
};

export async function processPayosWebhookJsonBody(
  body: unknown
): Promise<PayosWebhookHandleResult> {
  if (!isPayosCredentialsConfigured()) {
    logger.warn('PayOS webhook received but credentials not configured');
    return { status: 503 };
  }

  let verified: ReturnType<typeof verifyPaymentWebhookData>;
  try {
    verified = verifyPaymentWebhookData(body as Parameters<typeof verifyPaymentWebhookData>[0]);
  } catch {
    return { status: 401 };
  }

  const data = verified;
  const reference = data.reference?.trim();
  if (!reference) {
    return { status: 400 };
  }

  const existing = await txnRepo.findTransactionByPayosReference(reference);
  if (existing) {
    return { status: 200, duplicate: true };
  }

  const intent = await intentRepo.findIntentByPayosOrderCode(data.orderCode);
  if (!intent) {
    logger.warn('PayOS webhook: unknown orderCode', {
      orderCode: data.orderCode,
      reference,
    });
    return { status: 200 };
  }

  const orderId = String(intent.orderId);
  const order = await orderRepo.findOrderById(orderId);
  if (!order) {
    logger.error('PayOS webhook: intent references missing order', { orderId });
    return { status: 200 };
  }

  if (data.amount !== order.grandTotal) {
    logger.warn('PayOS webhook amount mismatch', {
      orderId,
      expected: order.grandTotal,
      got: data.amount,
    });
    await recordTxn({
      reference,
      orderId,
      payosOrderCode: data.orderCode,
      amount: data.amount,
      mappedStatus: 'ignored',
      payosCode: data.code,
      payosDesc: data.desc,
      paymentLinkId: data.paymentLinkId,
      rawPayloadMin: buildRawPayloadMin(data),
    });
    return { status: 200 };
  }

  const success = data.code === PAYOS_INNER_SUCCESS_CODE;

  if (!success) {
    await recordTxn({
      reference,
      orderId,
      payosOrderCode: data.orderCode,
      amount: data.amount,
      mappedStatus: 'failed',
      payosCode: data.code,
      payosDesc: data.desc,
      paymentLinkId: data.paymentLinkId,
      rawPayloadMin: buildRawPayloadMin(data),
    });
    await intentRepo.updateIntentByOrderCode(data.orderCode, {
      status: 'cancelled',
    });
    return { status: 200 };
  }

  if (env.PAYOS_LOYALTY_ASYNC) {
    const { enqueuePayosMarkPaidJob } = await import('../jobs/payosLoyalty.job.js');
    await enqueuePayosMarkPaidJob({
      orderId,
      reference,
      payosOrderCode: data.orderCode,
      amount: data.amount,
      currency: data.currency ?? 'VND',
      payosCode: data.code,
      payosDesc: data.desc,
      paymentLinkId: data.paymentLinkId,
      rawPayloadMin: buildRawPayloadMin(data),
    });
    return { status: 200 };
  }

  try {
    await orderService.markOrderPaid({
      orderId,
      performedByUserId: null,
    });
  } catch (e: unknown) {
    if (e instanceof AppError && e.statusCode === 409) {
      logger.warn('PayOS webhook mark paid skipped', {
        orderId,
        message: e.message,
      });
      return { status: 200 };
    }
    throw e;
  }

  await recordTxn({
    reference,
    orderId,
    payosOrderCode: data.orderCode,
    amount: data.amount,
    mappedStatus: 'paid',
    payosCode: data.code,
    payosDesc: data.desc,
    paymentLinkId: data.paymentLinkId,
    rawPayloadMin: buildRawPayloadMin(data),
  });
  await intentRepo.updateIntentByOrderCode(data.orderCode, { status: 'paid' });

  return { status: 200 };
}

async function recordTxn(input: {
  reference: string;
  orderId: string;
  payosOrderCode: number;
  amount: number;
  mappedStatus: PaymentTransactionMappedStatus;
  payosCode: string;
  payosDesc: string;
  paymentLinkId: string;
  rawPayloadMin: Record<string, unknown>;
}): Promise<void> {
  try {
    await txnRepo.createTransaction({
      payosReference: input.reference,
      orderId: input.orderId,
      payosOrderCode: input.payosOrderCode,
      amount: input.amount,
      currency: 'VND',
      mappedStatus: input.mappedStatus,
      payosCode: input.payosCode,
      payosDesc: input.payosDesc,
      paymentLinkId: input.paymentLinkId,
      rawPayloadMin: input.rawPayloadMin,
    });
  } catch (e: unknown) {
    if (isMongoDuplicateKeyError(e)) {
      return;
    }
    throw e;
  }
}

export async function listPaymentTransactionsPublic(input: {
  from?: string;
  to?: string;
  orderNumber?: string;
  payosReference?: string;
  mappedStatus?: string;
  page: number;
  limit: number;
}): Promise<{
  items: Array<{
    id: string;
    payosReference: string;
    orderId: string;
    orderNumber: string | null;
    payosOrderCode: number;
    amount: number;
    currency: string;
    mappedStatus: string;
    payosCode: string | null;
    payosDesc: string | null;
    paymentLinkId: string | null;
    rawPayloadMin: unknown;
    createdAt: string;
  }>;
  page: number;
  limit: number;
  total: number;
}> {
  let from: Date | undefined;
  let to: Date | undefined;
  if (input.from) {
    from = new Date(input.from);
    if (Number.isNaN(from.getTime())) {
      throw new AppError(400, 'Invalid from date');
    }
  }
  if (input.to) {
    to = new Date(input.to);
    if (Number.isNaN(to.getTime())) {
      throw new AppError(400, 'Invalid to date');
    }
  }

  const { items, total } = await txnRepo.listPaymentTransactions({
    from,
    to,
    orderNumber: input.orderNumber,
    payosReference: input.payosReference,
    mappedStatus: input.mappedStatus,
    page: input.page,
    limit: input.limit,
  });

  const orderIds = [...new Set(items.map((t) => String(t.orderId)))];
  const orders = await Promise.all(
    orderIds.map((id) => orderRepo.findOrderById(id))
  );
  const orderNumberById = new Map(
    orders.filter(Boolean).map((o) => [String(o!._id), o!.orderNumber])
  );

  return {
    items: items.map((t) => ({
      id: String(t._id),
      payosReference: t.payosReference,
      orderId: String(t.orderId),
      orderNumber: orderNumberById.get(String(t.orderId)) ?? null,
      payosOrderCode: t.payosOrderCode,
      amount: t.amount,
      currency: t.currency ?? 'VND',
      mappedStatus: t.mappedStatus,
      payosCode: t.payosCode ?? null,
      payosDesc: t.payosDesc ?? null,
      paymentLinkId: t.paymentLinkId ?? null,
      rawPayloadMin: t.rawPayloadMin ?? null,
      createdAt: (t as { createdAt?: Date }).createdAt?.toISOString() ?? '',
    })),
    page: input.page,
    limit: input.limit,
    total,
  };
}
