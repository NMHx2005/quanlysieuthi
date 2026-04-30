import { AppError } from '../middlewares/errorHandler';
import type { CustomerDocument } from '../models/Customer.model';
import * as customerRepo from '../repositories/customer.repository';
import * as userRepo from '../repositories/user.repository';
import type { PublicCustomer } from '../types/customer';
import { getDefaultBronzeTierId } from '../utils/seedMembershipTiers';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';
import { escapeRegex } from '../utils/regex';

export function toPublicCustomer(doc: CustomerDocument): PublicCustomer {
  const c = doc as CustomerDocument & { createdAt?: Date; updatedAt?: Date };
  return {
    id: String(c._id),
    email: c.email ?? undefined,
    phone: c.phone ?? undefined,
    firstName: c.firstName ?? undefined,
    lastName: c.lastName ?? undefined,
    userId: c.userId ? String(c.userId) : undefined,
    tierId: String(c.tierId),
    pointsBalance: c.pointsBalance,
    lifetimeSpendVnd: c.lifetimeSpendVnd,
    createdAt: (c.createdAt ?? new Date()).toISOString(),
    updatedAt: (c.updatedAt ?? new Date()).toISOString(),
  };
}

async function assertUniqueContact(input: {
  email?: string;
  phone?: string;
  excludeCustomerId?: string;
}): Promise<void> {
  if (input.phone?.trim()) {
    const existing = await customerRepo.findCustomerByPhone(input.phone.trim());
    if (existing && existing._id.toString() !== input.excludeCustomerId) {
      throw new AppError(409, 'Customer phone already exists');
    }
  }
  if (input.email?.trim()) {
    const existing = await customerRepo.findCustomerByEmail(
      input.email.trim().toLowerCase()
    );
    if (existing && existing._id.toString() !== input.excludeCustomerId) {
      throw new AppError(409, 'Customer email already exists');
    }
  }
}

async function assertUserLinkAvailable(userId: string): Promise<void> {
  const existing = await customerRepo.findCustomerByUserId(userId);
  if (existing) {
    throw new AppError(409, 'Another customer is already linked to this user');
  }
}

export async function createCustomer(input: {
  email?: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  userId?: string | null;
}): Promise<PublicCustomer> {
  await assertUniqueContact({ email: input.email, phone: input.phone });
  if (input.userId) {
    await assertUserLinkAvailable(input.userId);
    const user = await userRepo.findById(input.userId);
    if (!user || user.deletedAt) {
      throw new AppError(400, 'User not found');
    }
  }
  const bronzeId = await getDefaultBronzeTierId();
  try {
    const doc = await customerRepo.createCustomer({
      email: input.email?.trim().toLowerCase() || undefined,
      phone: input.phone?.trim() || undefined,
      firstName: input.firstName?.trim(),
      lastName: input.lastName?.trim(),
      userId: input.userId || undefined,
      tierId: bronzeId,
    });
    return toPublicCustomer(doc);
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      throw new AppError(409, 'Email, phone, or user link already in use');
    }
    throw err;
  }
}

export async function getCustomerById(id: string): Promise<PublicCustomer> {
  const doc = await customerRepo.findCustomerById(id);
  if (!doc) {
    throw new AppError(404, 'Customer not found');
  }
  return toPublicCustomer(doc);
}

export async function getCustomerByUserIdForMe(
  userId: string
): Promise<PublicCustomer> {
  const doc = await customerRepo.findCustomerByUserId(userId);
  if (!doc) {
    throw new AppError(404, 'Customer profile not linked');
  }
  return toPublicCustomer(doc);
}

export async function updateCustomer(
  id: string,
  patch: Partial<{
    email: string | null;
    phone: string | null;
    firstName: string;
    lastName: string;
    userId: string | null;
  }>
): Promise<PublicCustomer> {
  await assertUniqueContact({
    email: patch.email ?? undefined,
    phone: patch.phone ?? undefined,
    excludeCustomerId: id,
  });
  if (patch.userId !== undefined && patch.userId !== null) {
    await assertUserLinkAvailable(patch.userId);
    const user = await userRepo.findById(patch.userId);
    if (!user || user.deletedAt) {
      throw new AppError(400, 'User not found');
    }
  }
  const normalized: Record<string, unknown> = {};
  if (patch.email !== undefined) {
    normalized.email =
      patch.email === null || patch.email === ''
        ? undefined
        : patch.email.trim().toLowerCase();
  }
  if (patch.phone !== undefined) {
    normalized.phone =
      patch.phone === null || patch.phone === ''
        ? undefined
        : patch.phone.trim();
  }
  if (patch.firstName !== undefined) {
    normalized.firstName = patch.firstName.trim();
  }
  if (patch.lastName !== undefined) {
    normalized.lastName = patch.lastName.trim();
  }
  if (patch.userId !== undefined) {
    normalized.userId = patch.userId ?? undefined;
  }
  try {
    const doc = await customerRepo.updateCustomerById(id, normalized);
    if (!doc) {
      throw new AppError(404, 'Customer not found');
    }
    return toPublicCustomer(doc);
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      throw new AppError(409, 'Email, phone, or user link conflict');
    }
    throw err;
  }
}

export async function deleteCustomer(id: string): Promise<void> {
  const doc = await customerRepo.softDeleteCustomer(id);
  if (!doc) {
    throw new AppError(404, 'Customer not found');
  }
}

export async function listCustomers(params: {
  page: number;
  limit: number;
  q?: string;
}): Promise<{
  items: PublicCustomer[];
  total: number;
  page: number;
  limit: number;
}> {
  const skip = (params.page - 1) * params.limit;
  const searchRegex =
    params.q?.trim() !== undefined && params.q.trim() !== ''
      ? new RegExp(escapeRegex(params.q.trim()), 'i')
      : undefined;
  const { items, total } = await customerRepo.listCustomers({
    skip,
    limit: params.limit,
    searchRegex,
  });
  return {
    items: items.map((d) => toPublicCustomer(d)),
    total,
    page: params.page,
    limit: params.limit,
  };
}
