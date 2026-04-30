import type { FilterQuery } from 'mongoose';

import { PromotionModel, type PromotionDocument } from '../models/Promotion.model';

export async function createPromotion(
  input: Record<string, unknown>
): Promise<PromotionDocument> {
  const docs = await PromotionModel.create([input]);
  return docs[0]!;
}

export async function findPromotionById(
  id: string
): Promise<PromotionDocument | null> {
  return PromotionModel.findOne({ _id: id, deletedAt: null }).exec();
}

export async function findPromotionByCode(
  code: string
): Promise<PromotionDocument | null> {
  return PromotionModel.findOne({ code, deletedAt: null }).exec();
}

export async function updatePromotionById(
  id: string,
  patch: Record<string, unknown>
): Promise<PromotionDocument | null> {
  return PromotionModel.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: patch },
    { new: true }
  ).exec();
}

export async function softDeletePromotion(
  id: string
): Promise<PromotionDocument | null> {
  return PromotionModel.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: { deletedAt: new Date(), isActive: false } },
    { new: true }
  ).exec();
}

/** Rules active for engine at `asOf` (caller passes batch-loaded promotions). */
export async function listPromotionsForAdmin(filters: {
  skip: number;
  limit: number;
  q?: string;
  searchRegex?: RegExp;
  isActive?: boolean;
}): Promise<{ items: PromotionDocument[]; total: number }> {
  const filter: FilterQuery<PromotionDocument> = { deletedAt: null };
  if (filters.isActive !== undefined) {
    filter.isActive = filters.isActive;
  }
  if (filters.searchRegex) {
    filter.$or = [{ name: filters.searchRegex }, { code: filters.searchRegex }];
  }
  const [items, total] = await Promise.all([
    PromotionModel.find(filter)
      .sort({ priority: -1, createdAt: -1 })
      .skip(filters.skip)
      .limit(filters.limit)
      .exec(),
    PromotionModel.countDocuments(filter).exec(),
  ]);
  return { items, total };
}

export async function listActivePromotionsAt(
  asOf: Date
): Promise<PromotionDocument[]> {
  return PromotionModel.find({
    deletedAt: null,
    isActive: true,
    startsAt: { $lte: asOf },
    endsAt: { $gte: asOf },
  })
    .sort({ priority: -1 })
    .exec();
}
