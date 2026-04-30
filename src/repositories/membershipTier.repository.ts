import type { ClientSession, FilterQuery } from 'mongoose';

import {
  MembershipTierModel,
  type MembershipTierDocument,
} from '../models/MembershipTier.model';

export async function findTierById(
  id: string,
  session?: ClientSession | null
): Promise<MembershipTierDocument | null> {
  return MembershipTierModel.findOne({ _id: id, deletedAt: null })
    .session(session ?? null)
    .exec();
}

export async function findTierByCode(
  code: string
): Promise<MembershipTierDocument | null> {
  return MembershipTierModel.findOne({ code, deletedAt: null }).exec();
}

export async function listActiveTiers(
  session?: ClientSession | null
): Promise<MembershipTierDocument[]> {
  return MembershipTierModel.find({ isActive: true, deletedAt: null })
    .sort({ sortOrder: 1 })
    .session(session ?? null)
    .exec();
}

export async function listTiersForAdmin(filters: {
  skip: number;
  limit: number;
}): Promise<{ items: MembershipTierDocument[]; total: number }> {
  const filter: FilterQuery<MembershipTierDocument> = { deletedAt: null };
  const [items, total] = await Promise.all([
    MembershipTierModel.find(filter)
      .sort({ sortOrder: 1 })
      .skip(filters.skip)
      .limit(filters.limit)
      .exec(),
    MembershipTierModel.countDocuments(filter).exec(),
  ]);
  return { items, total };
}

export async function listActiveTiersPaginated(filters: {
  skip: number;
  limit: number;
}): Promise<{ items: MembershipTierDocument[]; total: number }> {
  const filter: FilterQuery<MembershipTierDocument> = {
    isActive: true,
    deletedAt: null,
  };
  const [items, total] = await Promise.all([
    MembershipTierModel.find(filter)
      .sort({ sortOrder: 1 })
      .skip(filters.skip)
      .limit(filters.limit)
      .exec(),
    MembershipTierModel.countDocuments(filter).exec(),
  ]);
  return { items, total };
}

export async function createTier(
  input: Record<string, unknown>
): Promise<MembershipTierDocument> {
  const docs = await MembershipTierModel.create([input]);
  return docs[0]!;
}

export async function updateTierById(
  id: string,
  patch: Record<string, unknown>
): Promise<MembershipTierDocument | null> {
  return MembershipTierModel.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: patch },
    { new: true }
  ).exec();
}
