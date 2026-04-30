import { AppError } from '../middlewares/errorHandler';
import * as brandRepo from '../repositories/brand.repository';
import * as productRepo from '../repositories/product.repository';
import type { BrandDocument } from '../models/Brand.model';
import type { PublicBrand } from '../types/catalog';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';
import { escapeRegex } from '../utils/regex';

function toPublicBrand(doc: BrandDocument): PublicBrand {
  const u = doc as unknown as BrandDocument & {
    createdAt?: Date;
    updatedAt?: Date;
  };
  return {
    id: String(u._id),
    name: u.name,
    slug: u.slug ?? undefined,
    description: u.description ?? undefined,
    isActive: u.isActive,
    createdAt: (u.createdAt ?? new Date()).toISOString(),
    updatedAt: (u.updatedAt ?? new Date()).toISOString(),
  };
}

export async function createBrand(input: {
  name: string;
  slug?: string;
  description?: string;
  isActive?: boolean;
}): Promise<PublicBrand> {
  try {
    const doc = await brandRepo.createBrand({
      name: input.name,
      slug: input.slug,
      description: input.description,
      isActive: input.isActive ?? true,
    });
    return toPublicBrand(doc);
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      throw new AppError(409, 'Brand name or slug already exists');
    }
    throw err;
  }
}

export async function getBrandById(id: string): Promise<PublicBrand> {
  const doc = await brandRepo.findBrandById(id);
  if (!doc) {
    throw new AppError(404, 'Brand not found');
  }
  return toPublicBrand(doc);
}

export async function updateBrand(
  id: string,
  patch: Partial<{
    name: string;
    slug: string;
    description: string;
    isActive: boolean;
  }>
): Promise<PublicBrand> {
  try {
    const doc = await brandRepo.updateBrandById(id, patch);
    if (!doc) {
      throw new AppError(404, 'Brand not found');
    }
    return toPublicBrand(doc);
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      throw new AppError(409, 'Brand slug already exists');
    }
    throw err;
  }
}

export async function deleteBrand(id: string): Promise<void> {
  const linked = await productRepo.countActiveProductsByBrand(id);
  if (linked > 0) {
    throw new AppError(
      409,
      'Cannot delete brand that still has products. Reassign products first.'
    );
  }
  const doc = await brandRepo.softDeleteBrand(id);
  if (!doc) {
    throw new AppError(404, 'Brand not found');
  }
}

export async function listBrands(params: {
  page: number;
  limit: number;
  q?: string;
  isActive?: boolean;
}): Promise<{ items: PublicBrand[]; total: number; page: number; limit: number }> {
  const skip = (params.page - 1) * params.limit;
  const searchRegex =
    params.q?.trim() !== undefined && params.q.trim() !== ''
      ? new RegExp(escapeRegex(params.q.trim()), 'i')
      : undefined;
  const { items, total } = await brandRepo.listBrands({
    skip,
    limit: params.limit,
    isActive: params.isActive,
    searchRegex,
  });
  return {
    items: items.map((d) => toPublicBrand(d)),
    total,
    page: params.page,
    limit: params.limit,
  };
}
