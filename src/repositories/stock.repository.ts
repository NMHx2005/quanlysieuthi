import type { ClientSession, FilterQuery } from 'mongoose';
import mongoose from 'mongoose';

import { StockModel, type StockDocument } from '../models/Stock.model';

export async function findStock(
  productId: string,
  locationId: string,
  session?: ClientSession | null
): Promise<StockDocument | null> {
  return StockModel.findOne({ productId, locationId })
    .session(session ?? null)
    .exec();
}

/**
 * Receipt: increment quantity; upsert Stock if missing. reorderPointOnInsert only applied on insert.
 */
export async function upsertIncrementReceipt(
  productId: string,
  locationId: string,
  amount: number,
  opts: { reorderPointOnInsert?: number | null; session?: ClientSession | null }
): Promise<StockDocument> {
  const { session, reorderPointOnInsert } = opts;
  const setOnInsert: Record<string, unknown> = {
    productId,
    locationId,
  };
  if (reorderPointOnInsert !== undefined && reorderPointOnInsert !== null) {
    setOnInsert.reorderPoint = reorderPointOnInsert;
  }
  const doc = await StockModel.findOneAndUpdate(
    { productId, locationId },
    { $inc: { quantity: amount }, $setOnInsert: setOnInsert },
    {
      new: true,
      upsert: true,
      session: session ?? undefined,
      setDefaultsOnInsert: true,
    }
  ).exec();
  if (!doc) {
    throw new Error('upsertIncrementReceipt failed');
  }
  return doc;
}

export async function decrementStockConditional(
  productId: string,
  locationId: string,
  amount: number,
  session?: ClientSession | null
): Promise<StockDocument | null> {
  return StockModel.findOneAndUpdate(
    {
      productId,
      locationId,
      quantity: { $gte: amount },
    },
    { $inc: { quantity: -amount } },
    { new: true, session: session ?? undefined }
  ).exec();
}

export async function adjustStockByDelta(
  productId: string,
  locationId: string,
  delta: number,
  session?: ClientSession | null
): Promise<StockDocument | null> {
  if (delta === 0) {
    return findStock(productId, locationId, session);
  }
  return StockModel.findOneAndUpdate(
    {
      productId,
      locationId,
      $expr: { $gte: [{ $add: ['$quantity', delta] }, 0] },
    },
    { $inc: { quantity: delta } },
    { new: true, session: session ?? undefined }
  ).exec();
}

export async function setStockQuantityAbsolute(
  productId: string,
  locationId: string,
  targetQuantity: number,
  opts: { reorderPointOnInsert?: number | null; session?: ClientSession | null }
): Promise<StockDocument> {
  const { session, reorderPointOnInsert } = opts;
  const setOnInsert: Record<string, unknown> = {
    productId,
    locationId,
  };
  if (reorderPointOnInsert !== undefined && reorderPointOnInsert !== null) {
    setOnInsert.reorderPoint = reorderPointOnInsert;
  }
  const doc = await StockModel.findOneAndUpdate(
    { productId, locationId },
    { $set: { quantity: targetQuantity }, $setOnInsert: setOnInsert },
    {
      new: true,
      upsert: true,
      session: session ?? undefined,
      setDefaultsOnInsert: true,
    }
  ).exec();
  if (!doc) {
    throw new Error('setStockQuantityAbsolute failed');
  }
  return doc;
}

export async function listStock(filters: {
  skip: number;
  limit: number;
  locationId?: string;
  productId?: string;
}): Promise<{ items: StockDocument[]; total: number }> {
  const filter: FilterQuery<StockDocument> = {};
  if (filters.locationId) {
    filter.locationId = filters.locationId;
  }
  if (filters.productId) {
    filter.productId = filters.productId;
  }
  const [items, total] = await Promise.all([
    StockModel.find(filter)
      .sort({ updatedAt: -1 })
      .skip(filters.skip)
      .limit(filters.limit)
      .exec(),
    StockModel.countDocuments(filter).exec(),
  ]);
  return { items, total };
}

export async function listLowStockAgg(filters: {
  locationId?: string;
  skip: number;
  limit: number;
}): Promise<
  {
    stock: StockDocument;
    effectiveReorderPoint: number;
    productDefaultReorder: number | null;
  }[]
> {
  const match: Record<string, unknown> = {};
  if (filters.locationId) {
    match.locationId = new mongoose.Types.ObjectId(filters.locationId);
  }

  const pipeline: Parameters<typeof StockModel.aggregate>[0] = [
    { $match: match },
    {
      $lookup: {
        from: 'products',
        localField: 'productId',
        foreignField: '_id',
        as: 'product',
      },
    },
    { $unwind: '$product' },
    {
      $match: {
        'product.deletedAt': null,
        'product.isActive': true,
      },
    },
    {
      $addFields: {
        effectiveReorderPoint: {
          $ifNull: ['$reorderPoint', '$product.defaultReorderPoint'],
        },
        productDefaultReorder: '$product.defaultReorderPoint',
      },
    },
    {
      $match: {
        effectiveReorderPoint: { $ne: null, $type: 'number' },
        $expr: { $lte: ['$quantity', '$effectiveReorderPoint'] },
      },
    },
    { $sort: { quantity: 1 } },
    { $skip: filters.skip },
    { $limit: filters.limit },
  ];

  const rows = await StockModel.aggregate<{
    _id: unknown;
    productId: unknown;
    locationId: unknown;
    quantity: number;
    reorderPoint: number | null;
    createdAt: Date;
    updatedAt: Date;
    effectiveReorderPoint: number;
    productDefaultReorder: number | null;
    product: unknown;
  }>(pipeline).exec();

  return rows.map((r) => ({
    stock: {
      _id: r._id,
      productId: r.productId,
      locationId: r.locationId,
      quantity: r.quantity,
      reorderPoint: r.reorderPoint ?? null,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    } as StockDocument,
    effectiveReorderPoint: r.effectiveReorderPoint,
    productDefaultReorder: r.productDefaultReorder,
  }));
}

export async function countLowStockAgg(filters: { locationId?: string }): Promise<number> {
  const match: Record<string, unknown> = {};
  if (filters.locationId) {
    match.locationId = new mongoose.Types.ObjectId(filters.locationId);
  }
  const pipeline: Parameters<typeof StockModel.aggregate>[0] = [
    { $match: match },
    {
      $lookup: {
        from: 'products',
        localField: 'productId',
        foreignField: '_id',
        as: 'product',
      },
    },
    { $unwind: '$product' },
    {
      $match: {
        'product.deletedAt': null,
        'product.isActive': true,
      },
    },
    {
      $addFields: {
        effectiveReorderPoint: {
          $ifNull: ['$reorderPoint', '$product.defaultReorderPoint'],
        },
      },
    },
    {
      $match: {
        effectiveReorderPoint: { $ne: null, $type: 'number' },
        $expr: { $lte: ['$quantity', '$effectiveReorderPoint'] },
      },
    },
    { $count: 'n' },
  ];
  const agg = await StockModel.aggregate<{ n: number }>(pipeline).exec();
  return agg[0]?.n ?? 0;
}
