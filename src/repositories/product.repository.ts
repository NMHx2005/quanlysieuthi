import type { FilterQuery } from 'mongoose';

import { ProductModel, type ProductDocument } from '../models/Product.model';

export async function countActiveProductsByCategory(
  categoryId: string
): Promise<number> {
  return ProductModel.countDocuments({
    categoryId,
    deletedAt: null,
  }).exec();
}

export async function countActiveProductsByBrand(brandId: string): Promise<number> {
  return ProductModel.countDocuments({
    brandId,
    deletedAt: null,
  }).exec();
}

export async function countActiveProductsBySupplier(
  supplierId: string
): Promise<number> {
  return ProductModel.countDocuments({
    supplierId,
    deletedAt: null,
  }).exec();
}

export async function createProduct(
  input: Record<string, unknown>
): Promise<ProductDocument> {
  const docs = await ProductModel.create([input]);
  return docs[0]!;
}

export async function findProductById(id: string): Promise<ProductDocument | null> {
  return ProductModel.findOne({ _id: id, deletedAt: null }).exec();
}

export async function updateProductById(
  id: string,
  patch: Record<string, unknown>
): Promise<ProductDocument | null> {
  return ProductModel.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: patch },
    { new: true }
  ).exec();
}

export async function softDeleteProduct(id: string): Promise<ProductDocument | null> {
  return ProductModel.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: { deletedAt: new Date(), isActive: false } },
    { new: true }
  ).exec();
}

export type ProductListFilters = {
  skip: number;
  limit: number;
  q?: string;
  searchRegex?: RegExp;
  categoryId?: string;
  brandId?: string;
  supplierId?: string;
  minPrice?: number;
  maxPrice?: number;
  isActive?: boolean;
};

export async function listProducts(
  filters: ProductListFilters
): Promise<{ items: ProductDocument[]; total: number }> {
  const filter: FilterQuery<ProductDocument> = { deletedAt: null };
  if (filters.isActive !== undefined) {
    filter.isActive = filters.isActive;
  }
  if (filters.categoryId) {
    filter.categoryId = filters.categoryId;
  }
  if (filters.brandId) {
    filter.brandId = filters.brandId;
  }
  if (filters.supplierId) {
    filter.supplierId = filters.supplierId;
  }
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    filter.listPrice = {};
    if (filters.minPrice !== undefined) {
      (filter.listPrice as Record<string, number>).$gte = filters.minPrice;
    }
    if (filters.maxPrice !== undefined) {
      (filter.listPrice as Record<string, number>).$lte = filters.maxPrice;
    }
  }
  if (filters.searchRegex) {
    filter.$or = [
      { name: filters.searchRegex },
      { sku: filters.searchRegex },
      { barcode: filters.searchRegex },
    ];
  }
  const [items, total] = await Promise.all([
    ProductModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(filters.skip)
      .limit(filters.limit)
      .exec(),
    ProductModel.countDocuments(filter).exec(),
  ]);
  return { items, total };
}
