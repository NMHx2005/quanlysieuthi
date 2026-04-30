import type { ClientSession, FilterQuery } from 'mongoose';

import {
  LoyaltyLedgerModel,
  type LoyaltyLedgerDocument,
} from '../models/LoyaltyLedger.model';

export async function createLedgerEntry(
  input: Record<string, unknown>,
  session?: ClientSession | null
): Promise<LoyaltyLedgerDocument> {
  const docs = await LoyaltyLedgerModel.create([input], {
    session: session ?? undefined,
  });
  return docs[0]!;
}

export async function findLedgerByClientReferenceId(
  clientReferenceId: string,
  session?: ClientSession | null
): Promise<LoyaltyLedgerDocument | null> {
  return LoyaltyLedgerModel.findOne({ clientReferenceId })
    .session(session ?? null)
    .exec();
}

export async function listLedgerByCustomer(filters: {
  customerId: string;
  skip: number;
  limit: number;
}): Promise<{ items: LoyaltyLedgerDocument[]; total: number }> {
  const filter: FilterQuery<LoyaltyLedgerDocument> = {
    customerId: filters.customerId,
  };
  const [items, total] = await Promise.all([
    LoyaltyLedgerModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(filters.skip)
      .limit(filters.limit)
      .exec(),
    LoyaltyLedgerModel.countDocuments(filter).exec(),
  ]);
  return { items, total };
}
