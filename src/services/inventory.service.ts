import mongoose from 'mongoose';

import { AppError } from '../middlewares/errorHandler';
import type { StockMovementDocument } from '../models/StockMovement.model';
import * as locationRepo from '../repositories/location.repository';
import * as productRepo from '../repositories/product.repository';
import * as stockRepo from '../repositories/stock.repository';
import * as movementRepo from '../repositories/stockMovement.repository';
import type {
  ApplyMovementInput,
  PublicLowStockRow,
  PublicStock,
  PublicStockMovement,
} from '../types/inventory';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';

function toPublicStock(doc: {
  _id: unknown;
  productId: unknown;
  locationId: unknown;
  quantity: number;
  reorderPoint?: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}): PublicStock {
  return {
    id: String(doc._id),
    productId: String(doc.productId),
    locationId: String(doc.locationId),
    quantity: doc.quantity,
    reorderPoint: doc.reorderPoint ?? null,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
    updatedAt: (doc.updatedAt ?? new Date()).toISOString(),
  };
}

function toPublicMovement(doc: StockMovementDocument): PublicStockMovement {
  const m = doc as StockMovementDocument & {
    createdAt?: Date;
    updatedAt?: Date;
    performedByUserId?: unknown;
    clientReferenceId?: string | null;
    note?: string | null;
  };
  return {
    id: String(m._id),
    movementType: m.movementType,
    deltaQty: m.deltaQty,
    quantityBefore: m.quantityBefore,
    quantityAfter: m.quantityAfter,
    productId: String(m.productId),
    locationId: String(m.locationId),
    clientReferenceId: m.clientReferenceId ?? null,
    note: m.note ?? null,
    performedByUserId: m.performedByUserId ? String(m.performedByUserId) : null,
    createdAt: (m.createdAt ?? new Date()).toISOString(),
    updatedAt: (m.updatedAt ?? new Date()).toISOString(),
  };
}

async function assertActiveProduct(productId: string): Promise<void> {
  const p = await productRepo.findProductById(productId);
  if (!p) {
    throw new AppError(404, 'Product not found');
  }
  if (!p.isActive || p.deletedAt) {
    throw new AppError(400, 'Product is not active');
  }
}

async function assertActiveLocation(locationId: string): Promise<void> {
  const loc = await locationRepo.findLocationById(locationId);
  if (!loc) {
    throw new AppError(404, 'Location not found');
  }
  if (!loc.isActive || loc.deletedAt) {
    throw new AppError(400, 'Location is not active');
  }
}

async function buildApplyResult(
  movementDoc: StockMovementDocument
): Promise<{ movement: PublicStockMovement; stock: PublicStock }> {
  const stockDoc = await stockRepo.findStock(
    String(movementDoc.productId),
    String(movementDoc.locationId)
  );
  if (!stockDoc) {
    throw new AppError(500, 'Stock row missing after movement');
  }
  return {
    movement: toPublicMovement(movementDoc),
    stock: toPublicStock(stockDoc),
  };
}

export type ApplyMovementPayload = ApplyMovementInput & {
  performedByUserId?: string | null;
};

/**
 * Single entry point for stock changes: updates Stock and appends StockMovement (append-only).
 */
export async function applyMovement(
  input: ApplyMovementPayload
): Promise<{ movement: PublicStockMovement; stock: PublicStock }> {
  const existing = await movementRepo.findMovementByClientReferenceId(
    input.clientReferenceId
  );
  if (existing) {
    return buildApplyResult(existing);
  }

  await assertActiveProduct(input.productId);
  await assertActiveLocation(input.locationId);

  const product = (await productRepo.findProductById(input.productId))!;
  const reorderOnInsert =
    product.defaultReorderPoint != null ? product.defaultReorderPoint : null;

  const session = await mongoose.startSession();
  try {
    let movementDoc: StockMovementDocument | null = null;
    await session.withTransaction(async () => {
      const dup = await movementRepo.findMovementByClientReferenceId(
        input.clientReferenceId,
        session
      );
      if (dup) {
        movementDoc = dup;
        return;
      }

      let quantityBefore = 0;
      let quantityAfter = 0;
      let deltaQty = 0;
      const note = input.note?.trim() || undefined;
      const performedBy = input.performedByUserId ?? null;

      const prior = await stockRepo.findStock(
        input.productId,
        input.locationId,
        session
      );
      quantityBefore = prior?.quantity ?? 0;

      switch (input.movementType) {
        case 'receipt': {
          const q = Math.floor(input.quantity);
          if (q <= 0) {
            throw new AppError(400, 'Receipt quantity must be positive');
          }
          const stock = await stockRepo.upsertIncrementReceipt(
            input.productId,
            input.locationId,
            q,
            { reorderPointOnInsert: reorderOnInsert, session }
          );
          quantityAfter = stock.quantity;
          deltaQty = q;
          break;
        }
        case 'issue': {
          const q = Math.floor(input.quantity);
          if (q <= 0) {
            throw new AppError(400, 'Issue quantity must be positive');
          }
          const stock = await stockRepo.decrementStockConditional(
            input.productId,
            input.locationId,
            q,
            session
          );
          if (!stock) {
            throw new AppError(
              400,
              'Insufficient stock for this issue',
              true,
              { code: 'INSUFFICIENT_STOCK' }
            );
          }
          quantityAfter = stock.quantity;
          deltaQty = -q;
          break;
        }
        case 'adjustment': {
          const d = Math.trunc(input.deltaQty);
          if (d === 0) {
            throw new AppError(400, 'Adjustment delta cannot be zero');
          }
          const stock = await stockRepo.adjustStockByDelta(
            input.productId,
            input.locationId,
            d,
            session
          );
          if (!stock) {
            throw new AppError(
              400,
              'Adjustment would result in negative quantity',
              true,
              { code: 'INVALID_ADJUSTMENT' }
            );
          }
          quantityAfter = stock.quantity;
          deltaQty = d;
          break;
        }
        case 'stocktake': {
          const target = Math.floor(input.targetQuantity);
          if (target < 0) {
            throw new AppError(400, 'Target quantity cannot be negative');
          }
          const stock = await stockRepo.setStockQuantityAbsolute(
            input.productId,
            input.locationId,
            target,
            { reorderPointOnInsert: reorderOnInsert, session }
          );
          quantityAfter = stock.quantity;
          deltaQty = quantityAfter - quantityBefore;
          break;
        }
        default: {
          const _exhaustive: never = input;
          throw new AppError(400, 'Unsupported movement type', true, {
            input: _exhaustive,
          });
        }
      }

      movementDoc = await movementRepo.createMovement(
        {
          movementType: input.movementType,
          deltaQty,
          quantityBefore,
          quantityAfter,
          productId: input.productId,
          locationId: input.locationId,
          clientReferenceId: input.clientReferenceId,
          note,
          performedByUserId: performedBy ?? undefined,
        },
        session
      );
    });

    if (!movementDoc) {
      const again = await movementRepo.findMovementByClientReferenceId(
        input.clientReferenceId
      );
      if (again) {
        return buildApplyResult(again);
      }
      throw new AppError(500, 'Movement was not recorded');
    }

    return buildApplyResult(movementDoc);
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      const dup = await movementRepo.findMovementByClientReferenceId(
        input.clientReferenceId
      );
      if (dup) {
        return buildApplyResult(dup);
      }
    }
    throw err;
  } finally {
    session.endSession();
  }
}

export async function listStock(params: {
  page: number;
  limit: number;
  locationId?: string;
  productId?: string;
}): Promise<{ items: PublicStock[]; total: number; page: number; limit: number }> {
  const skip = (params.page - 1) * params.limit;
  const { items, total } = await stockRepo.listStock({
    skip,
    limit: params.limit,
    locationId: params.locationId,
    productId: params.productId,
  });
  return {
    items: items.map((d) => toPublicStock(d)),
    total,
    page: params.page,
    limit: params.limit,
  };
}

export async function listMovements(params: {
  page: number;
  limit: number;
  locationId?: string;
  productId?: string;
}): Promise<{
  items: PublicStockMovement[];
  total: number;
  page: number;
  limit: number;
}> {
  const skip = (params.page - 1) * params.limit;
  const { items, total } = await movementRepo.listMovements({
    skip,
    limit: params.limit,
    locationId: params.locationId,
    productId: params.productId,
  });
  return {
    items: items.map((d) => toPublicMovement(d)),
    total,
    page: params.page,
    limit: params.limit,
  };
}

export async function listLowStock(params: {
  page: number;
  limit: number;
  locationId?: string;
}): Promise<{
  items: PublicLowStockRow[];
  total: number;
  page: number;
  limit: number;
}> {
  const skip = (params.page - 1) * params.limit;
  const [items, total] = await Promise.all([
    stockRepo.listLowStockAgg({
      locationId: params.locationId,
      skip,
      limit: params.limit,
    }),
    stockRepo.countLowStockAgg({ locationId: params.locationId }),
  ]);
  return {
    items: items.map((row) => ({
      ...toPublicStock(row.stock),
      effectiveReorderPoint: row.effectiveReorderPoint,
    })),
    total,
    page: params.page,
    limit: params.limit,
  };
}
