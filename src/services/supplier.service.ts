import { AppError } from '../middlewares/errorHandler';
import type { SupplierDocument } from '../models/Supplier.model';
import * as productRepo from '../repositories/product.repository';
import * as supplierRepo from '../repositories/supplier.repository';
import type { PublicSupplier } from '../types/catalog';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';
import { escapeRegex } from '../utils/regex';

function toPublicSupplier(doc: SupplierDocument): PublicSupplier {
  const u = doc as unknown as SupplierDocument & {
    createdAt?: Date;
    updatedAt?: Date;
  };
  return {
    id: String(u._id),
    code: u.code,
    name: u.name,
    contactName: u.contactName ?? undefined,
    phone: u.phone ?? undefined,
    email: u.email ?? undefined,
    address: u.address ?? undefined,
    status: u.status as PublicSupplier['status'],
    notes: u.notes ?? undefined,
    createdAt: (u.createdAt ?? new Date()).toISOString(),
    updatedAt: (u.updatedAt ?? new Date()).toISOString(),
  };
}

export async function createSupplier(input: {
  code: string;
  name: string;
  contactName?: string;
  phone?: string;
  email?: string;
  address?: string;
  status?: 'active' | 'inactive';
  notes?: string;
}): Promise<PublicSupplier> {
  try {
    const doc = await supplierRepo.createSupplier({
      code: input.code.trim().toUpperCase(),
      name: input.name.trim(),
      contactName: input.contactName?.trim(),
      phone: input.phone?.trim(),
      email: input.email?.trim() || undefined,
      address: input.address?.trim(),
      status: input.status ?? 'active',
      notes: input.notes?.trim(),
    });
    return toPublicSupplier(doc);
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      throw new AppError(409, 'Supplier code already exists');
    }
    throw err;
  }
}

export async function getSupplierById(id: string): Promise<PublicSupplier> {
  const doc = await supplierRepo.findSupplierById(id);
  if (!doc) {
    throw new AppError(404, 'Supplier not found');
  }
  return toPublicSupplier(doc);
}

export async function updateSupplier(
  id: string,
  patch: Partial<{
    code: string;
    name: string;
    contactName: string;
    phone: string;
    email: string;
    address: string;
    status: 'active' | 'inactive';
    notes: string;
  }>
): Promise<PublicSupplier> {
  const normalized: Record<string, unknown> = { ...patch };
  if (patch.code !== undefined) {
    normalized.code = patch.code.trim().toUpperCase();
  }
  if (patch.name !== undefined) {
    normalized.name = patch.name.trim();
  }
  try {
    const doc = await supplierRepo.updateSupplierById(id, normalized);
    if (!doc) {
      throw new AppError(404, 'Supplier not found');
    }
    return toPublicSupplier(doc);
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      throw new AppError(409, 'Supplier code already exists');
    }
    throw err;
  }
}

export async function deleteSupplier(id: string): Promise<void> {
  const linked = await productRepo.countActiveProductsBySupplier(id);
  if (linked > 0) {
    throw new AppError(
      409,
      'Cannot delete supplier that still has products. Reassign products first.'
    );
  }
  const doc = await supplierRepo.softDeleteSupplier(id);
  if (!doc) {
    throw new AppError(404, 'Supplier not found');
  }
}

export async function listSuppliers(params: {
  page: number;
  limit: number;
  q?: string;
  status?: 'active' | 'inactive';
}): Promise<{
  items: PublicSupplier[];
  total: number;
  page: number;
  limit: number;
}> {
  const skip = (params.page - 1) * params.limit;
  const searchRegex =
    params.q?.trim() !== undefined && params.q.trim() !== ''
      ? new RegExp(escapeRegex(params.q.trim()), 'i')
      : undefined;
  const { items, total } = await supplierRepo.listSuppliers({
    skip,
    limit: params.limit,
    status: params.status,
    searchRegex,
  });
  return {
    items: items.map((d) => toPublicSupplier(d)),
    total,
    page: params.page,
    limit: params.limit,
  };
}
