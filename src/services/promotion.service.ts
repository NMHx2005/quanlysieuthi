import { AppError } from '../middlewares/errorHandler';
import type { PromotionDocument } from '../models/Promotion.model';
import * as promotionRepo from '../repositories/promotion.repository';
import type { PublicPromotion } from '../types/promotion';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';
import { escapeRegex } from '../utils/regex';

function toPublic(doc: PromotionDocument): PublicPromotion {
  const p = doc as PromotionDocument & { createdAt?: Date; updatedAt?: Date };
  return {
    id: String(p._id),
    code: p.code,
    name: p.name,
    scope: p.scope as 'product' | 'category',
    targetId: String(p.targetId),
    percentOff: p.percentOff,
    priority: p.priority ?? 0,
    stackable: p.stackable ?? false,
    startsAt: (p.startsAt as Date).toISOString(),
    endsAt: (p.endsAt as Date).toISOString(),
    isActive: p.isActive,
    createdAt: (p.createdAt ?? new Date()).toISOString(),
    updatedAt: (p.updatedAt ?? new Date()).toISOString(),
  };
}

export async function createPromotion(input: {
  code: string;
  name: string;
  scope: 'product' | 'category';
  targetId: string;
  percentOff: number;
  priority?: number;
  stackable?: boolean;
  startsAt: string;
  endsAt: string;
  isActive?: boolean;
}): Promise<PublicPromotion> {
  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(input.endsAt);
  if (endsAt < startsAt) {
    throw new AppError(400, 'endsAt must be >= startsAt');
  }
  try {
    const doc = await promotionRepo.createPromotion({
      code: input.code.trim().toUpperCase(),
      name: input.name.trim(),
      scope: input.scope,
      targetId: input.targetId,
      percentOff: input.percentOff,
      priority: input.priority ?? 0,
      stackable: input.stackable ?? false,
      startsAt,
      endsAt,
      isActive: input.isActive ?? true,
    });
    return toPublic(doc);
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      throw new AppError(409, 'Promotion code already exists');
    }
    throw err;
  }
}

export async function updatePromotion(
  id: string,
  patch: Partial<{
    name: string;
    percentOff: number;
    priority: number;
    stackable: boolean;
    startsAt: string;
    endsAt: string;
    isActive: boolean;
  }>
): Promise<PublicPromotion> {
  const normalized: Record<string, unknown> = { ...patch };
  if (patch.name !== undefined) {
    normalized.name = patch.name.trim();
  }
  if (patch.startsAt !== undefined) {
    normalized.startsAt = new Date(patch.startsAt);
  }
  if (patch.endsAt !== undefined) {
    normalized.endsAt = new Date(patch.endsAt);
  }
  const doc = await promotionRepo.updatePromotionById(id, normalized);
  if (!doc) {
    throw new AppError(404, 'Promotion not found');
  }
  if (
    doc.startsAt &&
    doc.endsAt &&
    new Date(doc.endsAt) < new Date(doc.startsAt)
  ) {
    throw new AppError(400, 'endsAt must be >= startsAt');
  }
  return toPublic(doc);
}

export async function deletePromotion(id: string): Promise<void> {
  const doc = await promotionRepo.softDeletePromotion(id);
  if (!doc) {
    throw new AppError(404, 'Promotion not found');
  }
}

export async function getPromotionById(id: string): Promise<PublicPromotion> {
  const doc = await promotionRepo.findPromotionById(id);
  if (!doc) {
    throw new AppError(404, 'Promotion not found');
  }
  return toPublic(doc);
}

export async function listPromotions(params: {
  page: number;
  limit: number;
  q?: string;
  isActive?: boolean;
}): Promise<{
  items: PublicPromotion[];
  total: number;
  page: number;
  limit: number;
}> {
  const skip = (params.page - 1) * params.limit;
  const searchRegex =
    params.q?.trim() !== undefined && params.q.trim() !== ''
      ? new RegExp(escapeRegex(params.q.trim()), 'i')
      : undefined;
  const { items, total } = await promotionRepo.listPromotionsForAdmin({
    skip,
    limit: params.limit,
    searchRegex,
    isActive: params.isActive,
  });
  return {
    items: items.map((d) => toPublic(d)),
    total,
    page: params.page,
    limit: params.limit,
  };
}
