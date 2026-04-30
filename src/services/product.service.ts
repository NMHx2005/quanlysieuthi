import { AppError } from '../middlewares/errorHandler';
import type { ProductDocument } from '../models/Product.model';
import * as brandRepo from '../repositories/brand.repository';
import * as categoryRepo from '../repositories/category.repository';
import * as productRepo from '../repositories/product.repository';
import * as supplierRepo from '../repositories/supplier.repository';
import type { PublicProduct } from '../types/catalog';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';
import { escapeRegex } from '../utils/regex';

function toPublicProduct(doc: ProductDocument): PublicProduct {
  const u = doc as unknown as ProductDocument & {
    createdAt?: Date;
    updatedAt?: Date;
  };
  return {
    id: String(u._id),
    sku: u.sku,
    barcode: u.barcode ?? undefined,
    name: u.name,
    description: u.description ?? undefined,
    listPrice: u.listPrice,
    categoryId: String(u.categoryId),
    brandId: u.brandId ? String(u.brandId) : undefined,
    supplierId: u.supplierId ? String(u.supplierId) : undefined,
    isActive: u.isActive,
    imageUrls: Array.isArray(u.imageUrls) ? [...u.imageUrls] : [],
    defaultReorderPoint:
      u.defaultReorderPoint !== undefined && u.defaultReorderPoint !== null
        ? u.defaultReorderPoint
        : undefined,
    createdAt: (u.createdAt ?? new Date()).toISOString(),
    updatedAt: (u.updatedAt ?? new Date()).toISOString(),
  };
}

async function assertCategoryExists(id: string): Promise<void> {
  const c = await categoryRepo.findCategoryById(id);
  if (!c) {
    throw new AppError(400, 'Category not found');
  }
}

async function assertBrandExists(id: string): Promise<void> {
  const b = await brandRepo.findBrandById(id);
  if (!b) {
    throw new AppError(400, 'Brand not found');
  }
}

async function assertSupplierExists(id: string): Promise<void> {
  const s = await supplierRepo.findSupplierById(id);
  if (!s) {
    throw new AppError(400, 'Supplier not found');
  }
}

export async function createProduct(input: {
  sku: string;
  barcode?: string;
  name: string;
  description?: string;
  listPrice: number;
  categoryId: string;
  brandId?: string;
  supplierId?: string;
  isActive?: boolean;
  imageUrls?: string[];
  defaultReorderPoint?: number;
}): Promise<PublicProduct> {
  await assertCategoryExists(input.categoryId);
  if (input.brandId) {
    await assertBrandExists(input.brandId);
  }
  if (input.supplierId) {
    await assertSupplierExists(input.supplierId);
  }
  const payload: Record<string, unknown> = {
    sku: input.sku.trim().toUpperCase(),
    name: input.name.trim(),
    listPrice: input.listPrice,
    categoryId: input.categoryId,
    isActive: input.isActive ?? true,
    imageUrls: input.imageUrls ?? [],
  };
  if (input.description !== undefined) {
    payload.description = input.description.trim();
  }
  if (input.barcode !== undefined && input.barcode !== '') {
    payload.barcode = input.barcode.trim();
  }
  if (input.brandId) {
    payload.brandId = input.brandId;
  }
  if (input.supplierId) {
    payload.supplierId = input.supplierId;
  }
  if (input.defaultReorderPoint !== undefined) {
    payload.defaultReorderPoint = input.defaultReorderPoint;
  }
  try {
    const doc = await productRepo.createProduct(payload);
    return toPublicProduct(doc);
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      throw new AppError(409, 'SKU or barcode already exists');
    }
    throw err;
  }
}

export async function getProductById(id: string): Promise<PublicProduct> {
  const doc = await productRepo.findProductById(id);
  if (!doc) {
    throw new AppError(404, 'Product not found');
  }
  return toPublicProduct(doc);
}

export async function updateProduct(
  id: string,
  patch: Partial<{
    sku: string;
    barcode: string | null;
    name: string;
    description: string;
    listPrice: number;
    categoryId: string;
    brandId: string | null;
    supplierId: string | null;
    isActive: boolean;
    imageUrls: string[];
    defaultReorderPoint: number | null;
  }>
): Promise<PublicProduct> {
  if (patch.categoryId !== undefined) {
    await assertCategoryExists(patch.categoryId);
  }
  if (patch.brandId !== undefined && patch.brandId !== null) {
    await assertBrandExists(patch.brandId);
  }
  if (patch.supplierId !== undefined && patch.supplierId !== null) {
    await assertSupplierExists(patch.supplierId);
  }
  const normalized: Record<string, unknown> = { ...patch };
  if (patch.sku !== undefined) {
    normalized.sku = patch.sku.trim().toUpperCase();
  }
  if (patch.name !== undefined) {
    normalized.name = patch.name.trim();
  }
  if (patch.description !== undefined) {
    normalized.description = patch.description.trim();
  }
  if (patch.barcode === null) {
    normalized.barcode = null;
  } else if (patch.barcode !== undefined) {
    normalized.barcode = patch.barcode.trim();
  }
  try {
    const doc = await productRepo.updateProductById(id, normalized);
    if (!doc) {
      throw new AppError(404, 'Product not found');
    }
    return toPublicProduct(doc);
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      throw new AppError(409, 'SKU or barcode conflict');
    }
    throw err;
  }
}

export async function deleteProduct(id: string): Promise<void> {
  const doc = await productRepo.softDeleteProduct(id);
  if (!doc) {
    throw new AppError(404, 'Product not found');
  }
}

export async function listProducts(params: {
  page: number;
  limit: number;
  q?: string;
  categoryId?: string;
  brandId?: string;
  supplierId?: string;
  minPrice?: number;
  maxPrice?: number;
  isActive?: boolean;
}): Promise<{
  items: PublicProduct[];
  total: number;
  page: number;
  limit: number;
}> {
  const skip = (params.page - 1) * params.limit;
  const searchRegex =
    params.q?.trim() !== undefined && params.q.trim() !== ''
      ? new RegExp(escapeRegex(params.q.trim()), 'i')
      : undefined;
  const { items, total } = await productRepo.listProducts({
    skip,
    limit: params.limit,
    searchRegex,
    categoryId: params.categoryId,
    brandId: params.brandId,
    supplierId: params.supplierId,
    minPrice: params.minPrice,
    maxPrice: params.maxPrice,
    isActive: params.isActive,
  });
  return {
    items: items.map((d) => toPublicProduct(d)),
    total,
    page: params.page,
    limit: params.limit,
  };
}
