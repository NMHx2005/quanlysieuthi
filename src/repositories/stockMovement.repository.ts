import type { ClientSession, FilterQuery } from 'mongoose';

import {
  StockMovementModel,
  type StockMovementDocument,
} from '../models/StockMovement.model';

export async function createMovement(
  input: Record<string, unknown>,
  session?: ClientSession | null
): Promise<StockMovementDocument> {
  const docs = await StockMovementModel.create([input], {
    session: session ?? undefined,
  });
  return docs[0]!;
}

export async function findMovementByClientReferenceId(
  clientReferenceId: string,
  session?: ClientSession | null
): Promise<StockMovementDocument | null> {
  return StockMovementModel.findOne({ clientReferenceId })
    .session(session ?? null)
    .exec();
}

export async function listMovements(filters: {
  skip: number;
  limit: number;
  locationId?: string;
  productId?: string;
}): Promise<{ items: StockMovementDocument[]; total: number }> {
  const filter: FilterQuery<StockMovementDocument> = {};
  if (filters.locationId) {
    filter.locationId = filters.locationId;
  }
  if (filters.productId) {
    filter.productId = filters.productId;
  }
  const [items, total] = await Promise.all([
    StockMovementModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(filters.skip)
      .limit(filters.limit)
      .exec(),
    StockMovementModel.countDocuments(filter).exec(),
  ]);
  return { items, total };
}
