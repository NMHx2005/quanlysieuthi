import type { FilterQuery } from 'mongoose';

import { SupplierModel, type SupplierDocument } from '../models/Supplier.model';

export async function createSupplier(
  input: Record<string, unknown>
): Promise<SupplierDocument> {
  const docs = await SupplierModel.create([input]);
  return docs[0]!;
}

export async function findSupplierById(
  id: string
): Promise<SupplierDocument | null> {
  return SupplierModel.findOne({ _id: id, deletedAt: null }).exec();
}

export async function updateSupplierById(
  id: string,
  patch: Record<string, unknown>
): Promise<SupplierDocument | null> {
  return SupplierModel.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: patch },
    { new: true }
  ).exec();
}

export async function softDeleteSupplier(
  id: string
): Promise<SupplierDocument | null> {
  return SupplierModel.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: { deletedAt: new Date(), status: 'inactive' } },
    { new: true }
  ).exec();
}

export async function listSuppliers(filters: {
  skip: number;
  limit: number;
  searchRegex?: RegExp;
  status?: 'active' | 'inactive';
}): Promise<{ items: SupplierDocument[]; total: number }> {
  const parts: FilterQuery<SupplierDocument>[] = [{ deletedAt: null }];
  if (filters.status !== undefined) {
    parts.push({ status: filters.status });
  }
  if (filters.searchRegex) {
    parts.push({
      $or: [
        { name: filters.searchRegex },
        { code: filters.searchRegex },
        { email: filters.searchRegex },
      ],
    });
  }
  const filter: FilterQuery<SupplierDocument> =
    parts.length === 1 ? parts[0]! : { $and: parts };
  const [items, total] = await Promise.all([
    SupplierModel.find(filter)
      .sort({ name: 1 })
      .skip(filters.skip)
      .limit(filters.limit)
      .exec(),
    SupplierModel.countDocuments(filter).exec(),
  ]);
  return { items, total };
}
