import type { ClientSession, FilterQuery } from 'mongoose';

import { LocationModel, type LocationDocument } from '../models/Location.model';

export async function createLocation(input: {
  code: string;
  name: string;
  isActive?: boolean;
}): Promise<LocationDocument> {
  const docs = await LocationModel.create([input]);
  return docs[0]!;
}

export async function findLocationById(
  id: string,
  session?: ClientSession | null
): Promise<LocationDocument | null> {
  return LocationModel.findOne({ _id: id, deletedAt: null })
    .session(session ?? null)
    .exec();
}

export async function findLocationByCode(
  code: string
): Promise<LocationDocument | null> {
  return LocationModel.findOne({ code, deletedAt: null }).exec();
}

export async function updateLocationById(
  id: string,
  patch: Partial<Pick<LocationDocument, 'name' | 'isActive'>>
): Promise<LocationDocument | null> {
  return LocationModel.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: patch },
    { new: true }
  ).exec();
}

export async function softDeleteLocation(id: string): Promise<LocationDocument | null> {
  return LocationModel.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: { deletedAt: new Date(), isActive: false } },
    { new: true }
  ).exec();
}

export async function listLocations(filters: {
  skip: number;
  limit: number;
  q?: string;
  isActive?: boolean;
  searchRegex?: RegExp;
}): Promise<{ items: LocationDocument[]; total: number }> {
  const filter: FilterQuery<LocationDocument> = { deletedAt: null };
  if (filters.isActive !== undefined) {
    filter.isActive = filters.isActive;
  }
  if (filters.searchRegex) {
    filter.$or = [
      { name: filters.searchRegex },
      { code: filters.searchRegex },
    ];
  }
  const [items, total] = await Promise.all([
    LocationModel.find(filter)
      .sort({ code: 1 })
      .skip(filters.skip)
      .limit(filters.limit)
      .exec(),
    LocationModel.countDocuments(filter).exec(),
  ]);
  return { items, total };
}
