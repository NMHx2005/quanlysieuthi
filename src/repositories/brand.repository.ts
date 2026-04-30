import type { FilterQuery } from 'mongoose';

import { BrandModel, type BrandDocument } from '../models/Brand.model';

export async function createBrand(input: {
  name: string;
  slug?: string;
  description?: string;
  isActive?: boolean;
}): Promise<BrandDocument> {
  const docs = await BrandModel.create([input]);
  return docs[0]!;
}

export async function findBrandById(id: string): Promise<BrandDocument | null> {
  return BrandModel.findOne({ _id: id, deletedAt: null }).exec();
}

export async function updateBrandById(
  id: string,
  patch: Partial<
    Pick<BrandDocument, 'name' | 'slug' | 'description' | 'isActive'>
  >
): Promise<BrandDocument | null> {
  return BrandModel.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: patch },
    { new: true }
  ).exec();
}

export async function softDeleteBrand(id: string): Promise<BrandDocument | null> {
  return BrandModel.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: { deletedAt: new Date(), isActive: false } },
    { new: true }
  ).exec();
}

export async function listBrands(filters: {
  skip: number;
  limit: number;
  q?: string;
  isActive?: boolean;
  searchRegex?: RegExp;
}): Promise<{ items: BrandDocument[]; total: number }> {
  const filter: FilterQuery<BrandDocument> = { deletedAt: null };
  if (filters.isActive !== undefined) {
    filter.isActive = filters.isActive;
  }
  if (filters.searchRegex) {
    filter.$or = [
      { name: filters.searchRegex },
      { slug: filters.searchRegex },
    ];
  }
  const [items, total] = await Promise.all([
    BrandModel.find(filter)
      .sort({ name: 1 })
      .skip(filters.skip)
      .limit(filters.limit)
      .exec(),
    BrandModel.countDocuments(filter).exec(),
  ]);
  return { items, total };
}
