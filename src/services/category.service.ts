import { AppError } from '../middlewares/errorHandler';
import type { CategoryDocument } from '../models/Category.model';
import * as categoryRepo from '../repositories/category.repository';
import * as productRepo from '../repositories/product.repository';
import type { PublicCategory } from '../types/catalog';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';
import { escapeRegex } from '../utils/regex';

export type CategoryTreeNode = PublicCategory & { children: CategoryTreeNode[] };

function toPublicCategory(doc: CategoryDocument): PublicCategory {
  const u = doc as unknown as CategoryDocument & {
    createdAt?: Date;
    updatedAt?: Date;
  };
  return {
    id: String(u._id),
    name: u.name,
    slug: u.slug ?? undefined,
    parentId: u.parentId ? String(u.parentId) : undefined,
    sortOrder: u.sortOrder ?? 0,
    isActive: u.isActive,
    createdAt: (u.createdAt ?? new Date()).toISOString(),
    updatedAt: (u.updatedAt ?? new Date()).toISOString(),
  };
}

async function wouldCreateCycle(
  categoryId: string,
  newParentId: string
): Promise<boolean> {
  let walk: string | null = newParentId;
  while (walk) {
    if (walk === categoryId) {
      return true;
    }
    const node = await categoryRepo.findCategoryById(walk);
    if (!node) {
      break;
    }
    walk = node.parentId ? String(node.parentId) : null;
  }
  return false;
}

export async function createCategory(input: {
  name: string;
  slug?: string;
  parentId?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}): Promise<PublicCategory> {
  if (input.parentId) {
    const parent = await categoryRepo.findCategoryById(input.parentId);
    if (!parent) {
      throw new AppError(400, 'Parent category not found');
    }
  }
  try {
    const doc = await categoryRepo.createCategory({
      name: input.name,
      slug: input.slug,
      parentId: input.parentId ?? null,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    });
    return toPublicCategory(doc);
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      throw new AppError(409, 'Category slug already exists');
    }
    throw err;
  }
}

export async function getCategoryById(id: string): Promise<PublicCategory> {
  const doc = await categoryRepo.findCategoryById(id);
  if (!doc) {
    throw new AppError(404, 'Category not found');
  }
  return toPublicCategory(doc);
}

export async function updateCategory(
  id: string,
  patch: Partial<{
    name: string;
    slug: string;
    parentId: string | null;
    sortOrder: number;
    isActive: boolean;
  }>
): Promise<PublicCategory> {
  if (patch.parentId !== undefined && patch.parentId !== null) {
    const parent = await categoryRepo.findCategoryById(patch.parentId);
    if (!parent) {
      throw new AppError(400, 'Parent category not found');
    }
    const cycle = await wouldCreateCycle(id, patch.parentId);
    if (cycle) {
      throw new AppError(400, 'Invalid parent: would create a cycle');
    }
  }
  try {
    const doc = await categoryRepo.updateCategoryById(id, patch);
    if (!doc) {
      throw new AppError(404, 'Category not found');
    }
    return toPublicCategory(doc);
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      throw new AppError(409, 'Category slug already exists');
    }
    throw err;
  }
}

export async function deleteCategory(id: string): Promise<void> {
  const children = await categoryRepo.countActiveChildren(id);
  if (children > 0) {
    throw new AppError(
      409,
      'Cannot delete category that has subcategories. Remove or reassign children first.'
    );
  }
  const products = await productRepo.countActiveProductsByCategory(id);
  if (products > 0) {
    throw new AppError(
      409,
      'Cannot delete category that still has products. Reassign products first.'
    );
  }
  const doc = await categoryRepo.softDeleteCategory(id);
  if (!doc) {
    throw new AppError(404, 'Category not found');
  }
}

export async function listCategories(params: {
  page: number;
  limit: number;
  q?: string;
  isActive?: boolean;
  parentId?: string | null;
}): Promise<{
  items: PublicCategory[];
  total: number;
  page: number;
  limit: number;
}> {
  const skip = (params.page - 1) * params.limit;
  const searchRegex =
    params.q?.trim() !== undefined && params.q.trim() !== ''
      ? new RegExp(escapeRegex(params.q.trim()), 'i')
      : undefined;
  const { items, total } = await categoryRepo.listCategories({
    skip,
    limit: params.limit,
    isActive: params.isActive,
    searchRegex,
    parentId: params.parentId,
  });
  return {
    items: items.map((d) => toPublicCategory(d)),
    total,
    page: params.page,
    limit: params.limit,
  };
}

export async function getCategoryTree(): Promise<{ tree: CategoryTreeNode[] }> {
  const flat = await categoryRepo.findAllActiveCategories();
  const map = new Map<string, CategoryTreeNode>();
  flat.forEach((c) => {
    map.set(String(c._id), {
      ...toPublicCategory(c),
      children: [],
    });
  });
  const roots: CategoryTreeNode[] = [];
  flat.forEach((c) => {
    const node = map.get(String(c._id))!;
    const pid = c.parentId ? String(c.parentId) : null;
    if (pid && map.has(pid)) {
      map.get(pid)!.children.push(node);
    } else {
      roots.push(node);
    }
  });
  return { tree: roots };
}
