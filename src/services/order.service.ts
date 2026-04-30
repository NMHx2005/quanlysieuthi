import crypto from 'crypto';
import mongoose from 'mongoose';

import { AppError } from '../middlewares/errorHandler';
import type { PromotionDocument } from '../models/Promotion.model';
import type { OrderDocument } from '../models/Order.model';
import type { OrderLineDocument } from '../models/OrderLine.model';
import * as customerRepo from '../repositories/customer.repository';
import * as tierRepo from '../repositories/membershipTier.repository';
import * as idempotencyRepo from '../repositories/idempotency.repository';
import * as locationRepo from '../repositories/location.repository';
import * as orderRepo from '../repositories/order.repository';
import * as orderLineRepo from '../repositories/orderLine.repository';
import * as productRepo from '../repositories/product.repository';
import * as promotionRepo from '../repositories/promotion.repository';
import * as stockRepo from '../repositories/stock.repository';
import * as movementRepo from '../repositories/stockMovement.repository';
import * as loyaltyService from '../services/loyalty.service';
import type { PublicOrderDetail, PublicOrderLine } from '../types/order';
import { computeEarnPointsFromVnd } from '../utils/loyaltyPoints';
import {
  evaluatePromotions,
  type EngineCartLine,
  type EnginePromotionRule,
} from './promotionEngine';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';

function generateOrderNumber(): string {
  return `SO-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function mapPromotionsToEngineRules(
  docs: PromotionDocument[]
): EnginePromotionRule[] {
  return docs.map((d) => ({
    id: String(d._id),
    scope: d.scope as 'product' | 'category',
    targetId: String(d.targetId),
    percentOff: d.percentOff,
    priority: d.priority ?? 0,
    stackable: d.stackable ?? false,
  }));
}

function toPublicOrder(doc: OrderDocument): Omit<PublicOrderDetail, 'lines'> {
  const o = doc as OrderDocument & { createdAt?: Date; updatedAt?: Date };
  return {
    id: String(o._id),
    orderNumber: o.orderNumber,
    customerId: o.customerId ? String(o.customerId) : null,
    locationId: String(o.locationId),
    channel: o.channel as 'pos' | 'online',
    status: o.status as PublicOrderDetail['status'],
    currency: o.currency ?? 'VND',
    subtotal: o.subtotal,
    discountTotal: o.discountTotal,
    grandTotal: o.grandTotal,
    idempotencyKey: o.idempotencyKey ?? null,
    createdAt: (o.createdAt ?? new Date()).toISOString(),
    updatedAt: (o.updatedAt ?? new Date()).toISOString(),
  };
}

function toPublicLine(doc: OrderLineDocument): PublicOrderLine {
  const l = doc as OrderLineDocument & {
    appliedPromotionIds?: unknown[];
  };
  const ids = Array.isArray(l.appliedPromotionIds)
    ? l.appliedPromotionIds.map((x) => String(x))
    : [];
  return {
    id: String(l._id),
    productId: String(l.productId),
    quantity: l.quantity,
    unitPriceSnapshot:
      l.unitPriceSnapshot !== undefined && l.unitPriceSnapshot !== null
        ? l.unitPriceSnapshot
        : null,
    lineDiscount: l.lineDiscount ?? 0,
    lineTotal:
      l.lineTotal !== undefined && l.lineTotal !== null ? l.lineTotal : null,
    appliedPromotionIds: ids,
    productNameSnapshot: l.productNameSnapshot ?? null,
  };
}

async function buildPublicDetail(orderId: string): Promise<PublicOrderDetail> {
  const order = await orderRepo.findOrderById(orderId);
  if (!order) {
    throw new AppError(404, 'Order not found');
  }
  const lines = await orderLineRepo.listLinesByOrderId(orderId);
  return {
    ...toPublicOrder(order),
    lines: lines.map(toPublicLine),
  };
}

export async function previewCart(input: {
  lines: { productId: string; quantity: number }[];
  asOf?: Date;
}): Promise<{
  evaluation: ReturnType<typeof evaluatePromotions>;
}> {
  if (input.lines.length === 0) {
    throw new AppError(400, 'Cart must have at least one line');
  }
  const productIds = [...new Set(input.lines.map((l) => l.productId))];
  const products = await productRepo.findProductsByIds(productIds);
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const asOf = input.asOf ?? new Date();
  const promoDocs = await promotionRepo.listActivePromotionsAt(asOf);
  const rules = mapPromotionsToEngineRules(promoDocs);

  const cartLines: EngineCartLine[] = [];
  for (const line of input.lines) {
    const p = byId.get(line.productId);
    if (!p) {
      throw new AppError(400, `Product not found: ${line.productId}`);
    }
    cartLines.push({
      productId: String(p._id),
      categoryId: String(p.categoryId),
      quantity: line.quantity,
      unitPrice: p.listPrice,
    });
  }

  return {
    evaluation: evaluatePromotions(cartLines, rules),
  };
}

export async function createDraftOrder(input: {
  locationId: string;
  channel: 'pos' | 'online';
  customerId?: string | null;
  lines: { productId: string; quantity: number }[];
  idempotencyKey?: string | null;
}): Promise<PublicOrderDetail> {
  if (input.idempotencyKey?.trim()) {
    const existing = await orderRepo.findOrderByIdempotencyKey(
      input.idempotencyKey.trim()
    );
    if (existing) {
      return buildPublicDetail(String(existing._id));
    }
  }

  if (input.lines.length === 0) {
    throw new AppError(400, 'Order needs at least one line');
  }

  const loc = await locationRepo.findLocationById(input.locationId);
  if (!loc || !loc.isActive || loc.deletedAt) {
    throw new AppError(400, 'Location not found or inactive');
  }

  if (input.customerId) {
    const c = await customerRepo.findCustomerById(input.customerId);
    if (!c) {
      throw new AppError(400, 'Customer not found');
    }
  }

  const productIds = [...new Set(input.lines.map((l) => l.productId))];
  const products = await productRepo.findProductsByIds(productIds);
  if (products.length !== productIds.length) {
    throw new AppError(400, 'One or more products not found or inactive');
  }

  try {
    const order = await orderRepo.createOrder({
      orderNumber: generateOrderNumber(),
      locationId: input.locationId,
      channel: input.channel,
      customerId: input.customerId ?? undefined,
      status: 'draft',
      subtotal: 0,
      discountTotal: 0,
      grandTotal: 0,
      ...(input.idempotencyKey?.trim()
        ? { idempotencyKey: input.idempotencyKey.trim() }
        : {}),
    });

    const lineDocs = input.lines.map((l) => ({
      orderId: order._id,
      productId: l.productId,
      quantity: l.quantity,
      unitPriceSnapshot: null,
      lineDiscount: 0,
      lineTotal: null,
      appliedPromotionIds: [],
      productNameSnapshot: null,
    }));

    await orderLineRepo.createOrderLines(lineDocs);
    return buildPublicDetail(String(order._id));
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err) && input.idempotencyKey?.trim()) {
      const existing = await orderRepo.findOrderByIdempotencyKey(
        input.idempotencyKey.trim()
      );
      if (existing) {
        return buildPublicDetail(String(existing._id));
      }
    }
    throw err;
  }
}

export async function checkoutOrder(input: {
  orderId: string;
  checkoutIdempotencyKey?: string | null;
  performedByUserId?: string | null;
}): Promise<PublicOrderDetail> {
  if (input.checkoutIdempotencyKey?.trim()) {
    const rec = await idempotencyRepo.findByKeyAndOperation(
      input.checkoutIdempotencyKey.trim(),
      'checkout'
    );
    if (rec) {
      return buildPublicDetail(String(rec.orderId));
    }
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const order = await orderRepo.findOrderById(input.orderId, session);
      if (!order) {
        throw new AppError(404, 'Order not found');
      }
      if (order.status !== 'draft') {
        throw new AppError(409, 'Order is not in draft status');
      }

      const loc = await locationRepo.findLocationById(
        String(order.locationId),
        session
      );
      if (!loc || !loc.isActive || loc.deletedAt) {
        throw new AppError(400, 'Location not found or inactive');
      }

      const draftLines = await orderLineRepo.listLinesByOrderId(
        input.orderId,
        session
      );
      if (draftLines.length === 0) {
        throw new AppError(400, 'Order has no lines');
      }

      const productIds = [
        ...new Set(draftLines.map((l) => String(l.productId))),
      ];
      const products = await productRepo.findProductsByIds(productIds);
      const byId = new Map(products.map((p) => [String(p._id), p]));
      if (products.length !== productIds.length) {
        throw new AppError(400, 'Product missing or inactive');
      }

      const promoDocs = await promotionRepo.listActivePromotionsAt(new Date());
      const rules = mapPromotionsToEngineRules(promoDocs);

      const cartLines: EngineCartLine[] = draftLines.map((dl) => {
        const p = byId.get(String(dl.productId))!;
        return {
          productId: String(p._id),
          categoryId: String(p.categoryId),
          quantity: dl.quantity,
          unitPrice: p.listPrice,
        };
      });

      const evaluation = evaluatePromotions(cartLines, rules);

      const orderNum = order.orderNumber;

      for (let i = 0; i < evaluation.lines.length; i++) {
        const ev = evaluation.lines[i]!;
        const qty = ev.quantity;
        const productId = ev.productId;
        const prior = await stockRepo.findStock(
          productId,
          String(order.locationId),
          session
        );
        const quantityBefore = prior?.quantity ?? 0;

        const updated = await stockRepo.decrementStockConditional(
          productId,
          String(order.locationId),
          qty,
          session
        );
        if (!updated) {
          throw new AppError(
            400,
            `Insufficient stock for product ${productId}`,
            true,
            { code: 'INSUFFICIENT_STOCK' }
          );
        }
        const quantityAfter = updated.quantity;

        await movementRepo.createMovement(
          {
            movementType: 'sale_issue',
            deltaQty: -qty,
            quantityBefore,
            quantityAfter,
            productId,
            locationId: order.locationId,
            clientReferenceId: `sale:${input.orderId}:${i}:${productId}`,
            note: `Sale ${orderNum}`,
          },
          session
        );
      }

      await orderLineRepo.deleteLinesByOrderId(input.orderId, session);

      const newLines = evaluation.lines.map((ev) => {
        const p = byId.get(ev.productId)!;
        return {
          orderId: order._id,
          productId: ev.productId,
          quantity: ev.quantity,
          unitPriceSnapshot: ev.unitPrice,
          lineDiscount: ev.lineDiscount,
          lineTotal: ev.lineTotal,
          appliedPromotionIds: ev.appliedPromotionIds.map(
            (id) => new mongoose.Types.ObjectId(id)
          ),
          productNameSnapshot: p.name,
        };
      });

      await orderLineRepo.createOrderLines(newLines, session);

      await orderRepo.updateOrderById(
        input.orderId,
        {
          subtotal: evaluation.subtotal,
          discountTotal: evaluation.discountTotal,
          grandTotal: evaluation.grandTotal,
          status: 'confirmed',
          ...(input.checkoutIdempotencyKey?.trim()
            ? { checkoutIdempotencyKey: input.checkoutIdempotencyKey.trim() }
            : {}),
        },
        session
      );

      if (input.checkoutIdempotencyKey?.trim()) {
        try {
          await idempotencyRepo.createIdempotencyRecord(
            {
              key: input.checkoutIdempotencyKey.trim(),
              operation: 'checkout',
              orderId: input.orderId,
            },
            session
          );
        } catch (e: unknown) {
          if (isMongoDuplicateKeyError(e)) {
            throw new AppError(409, 'Checkout idempotency key already used');
          }
          throw e;
        }
      }
    });

    return buildPublicDetail(input.orderId);
  } finally {
    session.endSession();
  }
}

export async function markOrderPaid(input: {
  orderId: string;
  performedByUserId?: string | null;
}): Promise<PublicOrderDetail> {
  const order = await orderRepo.findOrderById(input.orderId);
  if (!order) {
    throw new AppError(404, 'Order not found');
  }
  if (order.status === 'paid') {
    return buildPublicDetail(input.orderId);
  }
  if (order.status !== 'confirmed') {
    throw new AppError(
      409,
      'Only confirmed orders can be marked paid',
      true,
      { code: 'INVALID_ORDER_STATE' }
    );
  }

  const earnRef = `earn:order:${input.orderId}`;
  const cust = order.customerId
    ? await customerRepo.findCustomerById(String(order.customerId))
    : null;
  const tier = cust
    ? await tierRepo.findTierById(String(cust.tierId))
    : null;
  const ptsEarned =
    cust &&
    tier &&
    order.grandTotal > 0
      ? computeEarnPointsFromVnd(order.grandTotal, tier)
      : 0;

  if (cust && tier && ptsEarned > 0) {
    await loyaltyService.earnPoints({
      customerId: String(order.customerId),
      clientReferenceId: earnRef,
      amountVnd: order.grandTotal,
      orderId: input.orderId,
      note: `Earn from order ${order.orderNumber}`,
      performedByUserId: input.performedByUserId ?? null,
    });
  }

  await orderRepo.updateOrderById(input.orderId, {
    status: 'paid',
    loyaltyEarnClientRef: earnRef,
  });

  return buildPublicDetail(input.orderId);
}

export async function getOrderById(orderId: string): Promise<PublicOrderDetail> {
  return buildPublicDetail(orderId);
}
