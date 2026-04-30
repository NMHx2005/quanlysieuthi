import { AppError } from '../middlewares/errorHandler';
import type { LocationDocument } from '../models/Location.model';
import * as locationRepo from '../repositories/location.repository';
import type { PublicLocation } from '../types/inventory';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';
import { escapeRegex } from '../utils/regex';

function toPublicLocation(doc: LocationDocument): PublicLocation {
  const u = doc as LocationDocument & { createdAt?: Date; updatedAt?: Date };
  return {
    id: String(u._id),
    code: u.code,
    name: u.name,
    isActive: u.isActive,
    createdAt: (u.createdAt ?? new Date()).toISOString(),
    updatedAt: (u.updatedAt ?? new Date()).toISOString(),
  };
}

export async function createLocation(input: {
  code: string;
  name: string;
  isActive?: boolean;
}): Promise<PublicLocation> {
  try {
    const doc = await locationRepo.createLocation({
      code: input.code.trim().toUpperCase(),
      name: input.name,
      isActive: input.isActive ?? true,
    });
    return toPublicLocation(doc);
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      throw new AppError(409, 'Location code already exists');
    }
    throw err;
  }
}

export async function getLocationById(id: string): Promise<PublicLocation> {
  const doc = await locationRepo.findLocationById(id);
  if (!doc) {
    throw new AppError(404, 'Location not found');
  }
  return toPublicLocation(doc);
}

export async function updateLocation(
  id: string,
  patch: Partial<{ name: string; isActive: boolean }>
): Promise<PublicLocation> {
  const doc = await locationRepo.updateLocationById(id, patch);
  if (!doc) {
    throw new AppError(404, 'Location not found');
  }
  return toPublicLocation(doc);
}

export async function deleteLocation(id: string): Promise<void> {
  const doc = await locationRepo.softDeleteLocation(id);
  if (!doc) {
    throw new AppError(404, 'Location not found');
  }
}

export async function listLocations(params: {
  page: number;
  limit: number;
  q?: string;
  isActive?: boolean;
}): Promise<{ items: PublicLocation[]; total: number; page: number; limit: number }> {
  const skip = (params.page - 1) * params.limit;
  const searchRegex =
    params.q?.trim() !== undefined && params.q.trim() !== ''
      ? new RegExp(escapeRegex(params.q.trim()), 'i')
      : undefined;
  const { items, total } = await locationRepo.listLocations({
    skip,
    limit: params.limit,
    isActive: params.isActive,
    searchRegex,
  });
  return {
    items: items.map((d) => toPublicLocation(d)),
    total,
    page: params.page,
    limit: params.limit,
  };
}
