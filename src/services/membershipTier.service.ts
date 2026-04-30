import { AppError } from '../middlewares/errorHandler';
import type { MembershipTierDocument } from '../models/MembershipTier.model';
import * as tierRepo from '../repositories/membershipTier.repository';
import type { PublicMembershipTier } from '../types/customer';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';

function toPublic(doc: MembershipTierDocument): PublicMembershipTier {
  const t = doc as MembershipTierDocument & { createdAt?: Date; updatedAt?: Date };
  return {
    id: String(t._id),
    code: t.code,
    name: t.name,
    sortOrder: t.sortOrder,
    minLifetimeSpendVnd: t.minLifetimeSpendVnd,
    minLifetimePoints: t.minLifetimePoints,
    earnPointsPer1000Vnd: t.earnPointsPer1000Vnd,
    maxEarnPointsPerOrder: t.maxEarnPointsPerOrder ?? null,
    isActive: t.isActive,
    createdAt: (t.createdAt ?? new Date()).toISOString(),
    updatedAt: (t.updatedAt ?? new Date()).toISOString(),
  };
}

export async function listTiersPublic(params: {
  page: number;
  limit: number;
}): Promise<{
  items: PublicMembershipTier[];
  total: number;
  page: number;
  limit: number;
}> {
  const skip = (params.page - 1) * params.limit;
  const { items, total } = await tierRepo.listActiveTiersPaginated({
    skip,
    limit: params.limit,
  });
  return {
    items: items.map((d) => toPublic(d)),
    total,
    page: params.page,
    limit: params.limit,
  };
}

export async function createTier(input: {
  code: string;
  name: string;
  sortOrder: number;
  minLifetimeSpendVnd: number;
  minLifetimePoints: number;
  earnPointsPer1000Vnd: number;
  maxEarnPointsPerOrder?: number | null;
  isActive?: boolean;
}): Promise<PublicMembershipTier> {
  try {
    const doc = await tierRepo.createTier({
      code: input.code.trim().toUpperCase(),
      name: input.name.trim(),
      sortOrder: input.sortOrder,
      minLifetimeSpendVnd: input.minLifetimeSpendVnd,
      minLifetimePoints: input.minLifetimePoints,
      earnPointsPer1000Vnd: input.earnPointsPer1000Vnd,
      maxEarnPointsPerOrder: input.maxEarnPointsPerOrder ?? null,
      isActive: input.isActive ?? true,
    });
    return toPublic(doc);
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      throw new AppError(409, 'Tier code already exists');
    }
    throw err;
  }
}

export async function updateTier(
  id: string,
  patch: Partial<{
    name: string;
    sortOrder: number;
    minLifetimeSpendVnd: number;
    minLifetimePoints: number;
    earnPointsPer1000Vnd: number;
    maxEarnPointsPerOrder: number | null;
    isActive: boolean;
  }>
): Promise<PublicMembershipTier> {
  const normalized: Record<string, unknown> = { ...patch };
  if (patch.name !== undefined) {
    normalized.name = patch.name.trim();
  }
  try {
    const doc = await tierRepo.updateTierById(id, normalized);
    if (!doc) {
      throw new AppError(404, 'Tier not found');
    }
    return toPublic(doc);
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      throw new AppError(409, 'Tier conflict');
    }
    throw err;
  }
}
