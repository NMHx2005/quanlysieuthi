import type { FilterQuery } from 'mongoose';

import { CategoryModel, type CategoryDocument } from '../models/Category.model';

export async function createCategory(input: {
  name: string;
  slug?: string;
  parentId?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}): Promise<CategoryDocument> {
  const docs = await CategoryModel.create([
    {
      name: input.name,
      slug: input.slug,
      parentId: input.parentId ?? null,
      sortOrder: input.sortOrder ?? 0,
      isActive: input.isActive ?? true,
    },
  ]);
  return docs[0]!;
}

export async function findCategoryById(
  id: string
): Promise<CategoryDocument | null> {
  return CategoryModel.findOne({ _id: id, deletedAt: null }).exec();
}

export async function updateCategoryById(
  id: string,
  patch: Partial<{
    name: string;
    slug: string;
    parentId: string | null;
    sortOrder: number;
    isActive: boolean;
  }>
): Promise<CategoryDocument | null> {
  return CategoryModel.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: patch },
    { new: true }
  ).exec();
}

export async function softDeleteCategory(
  id: string
): Promise<CategoryDocument | null> {
  return CategoryModel.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: { deletedAt: new Date(), isActive: false } },
    { new: true }
  ).exec();
}

export async function countActiveChildren(parentId: string): Promise<number> {
  return CategoryModel.countDocuments({
    parentId,
    deletedAt: null,
  }).exec();
}

export async function listCategories(filters: {
  skip: number;
  limit: number;
  isActive?: boolean;
  searchRegex?: RegExp;
  parentId?: string | null;
}): Promise<{ items: CategoryDocument[]; total: number }> {
  const parts: FilterQuery<CategoryDocument>[] = [{ deletedAt: null }];
  if (filters.isActive !== undefined) {
    parts.push({ isActive: filters.isActive });
  }
  if (filters.parentId !== undefined) {
    if (filters.parentId === null) {
      parts.push({
        $or: [{ parentId: null }, { parentId: { $exists: false } }],
      });
    } else {
      parts.push({ parentId: filters.parentId });
    }
  }
  if (filters.searchRegex) {
    parts.push({
      $or: [{ name: filters.searchRegex }, { slug: filters.searchRegex }],
    });
  }
  const filter: FilterQuery<CategoryDocument> =
    parts.length === 1 ? parts[0]! : { $and: parts };
  const [items, total] = await Promise.all([
    CategoryModel.find(filter)
      .sort({ sortOrder: 1, name: 1 })
      .skip(filters.skip)
      .limit(filters.limit)
      .exec(),
    CategoryModel.countDocuments(filter).exec(),
  ]);
  return { items, total };
}

export async function findAllActiveCategories(): Promise<CategoryDocument[]> {
  return CategoryModel.find({ deletedAt: null })
    .sort({ sortOrder: 1, name: 1 })
    .exec();
}
