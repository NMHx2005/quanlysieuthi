import type { ClientSession, FilterQuery } from 'mongoose';

import { CustomerModel, type CustomerDocument } from '../models/Customer.model';

export async function createCustomer(
  input: Record<string, unknown>
): Promise<CustomerDocument> {
  const docs = await CustomerModel.create([input]);
  return docs[0]!;
}

export async function findCustomerById(
  id: string,
  session?: ClientSession | null
): Promise<CustomerDocument | null> {
  return CustomerModel.findOne({ _id: id, deletedAt: null })
    .session(session ?? null)
    .exec();
}

export async function findCustomerByUserId(
  userId: string
): Promise<CustomerDocument | null> {
  return CustomerModel.findOne({ userId, deletedAt: null }).exec();
}

export async function findCustomerByPhone(
  phone: string
): Promise<CustomerDocument | null> {
  return CustomerModel.findOne({ phone, deletedAt: null }).exec();
}

export async function findCustomerByEmail(
  email: string
): Promise<CustomerDocument | null> {
  return CustomerModel.findOne({ email, deletedAt: null }).exec();
}

export async function updateCustomerById(
  id: string,
  patch: Record<string, unknown>
): Promise<CustomerDocument | null> {
  return CustomerModel.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: patch },
    { new: true }
  ).exec();
}

export async function softDeleteCustomer(id: string): Promise<CustomerDocument | null> {
  return CustomerModel.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: { deletedAt: new Date() } },
    { new: true }
  ).exec();
}

export async function listCustomers(filters: {
  skip: number;
  limit: number;
  q?: string;
  searchRegex?: RegExp;
}): Promise<{ items: CustomerDocument[]; total: number }> {
  const filter: FilterQuery<CustomerDocument> = { deletedAt: null };
  if (filters.searchRegex) {
    filter.$or = [
      { firstName: filters.searchRegex },
      { lastName: filters.searchRegex },
      { email: filters.searchRegex },
      { phone: filters.searchRegex },
    ];
  }
  const [items, total] = await Promise.all([
    CustomerModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(filters.skip)
      .limit(filters.limit)
      .exec(),
    CustomerModel.countDocuments(filter).exec(),
  ]);
  return { items, total };
}

/**
 * Atomic earn: increment points and optional lifetime spend.
 */
export async function incrementCustomerPointsAndSpend(
  customerId: string,
  deltaPoints: number,
  deltaSpendVnd: number,
  session?: ClientSession | null
): Promise<CustomerDocument | null> {
  const inc: Record<string, number> = { pointsBalance: deltaPoints };
  if (deltaSpendVnd !== 0) {
    inc.lifetimeSpendVnd = deltaSpendVnd;
  }
  return CustomerModel.findOneAndUpdate(
    { _id: customerId, deletedAt: null },
    { $inc: inc },
    { new: true, session: session ?? undefined }
  ).exec();
}

/**
 * Redeem: decrement points only if balance >= amount.
 */
export async function decrementPointsConditional(
  customerId: string,
  amount: number,
  session?: ClientSession | null
): Promise<CustomerDocument | null> {
  return CustomerModel.findOneAndUpdate(
    {
      _id: customerId,
      deletedAt: null,
      pointsBalance: { $gte: amount },
    },
    { $inc: { pointsBalance: -amount } },
    { new: true, session: session ?? undefined }
  ).exec();
}

/**
 * Apply signed adjustment; result must stay non-negative.
 */
export async function adjustPointsConditional(
  customerId: string,
  delta: number,
  session?: ClientSession | null
): Promise<CustomerDocument | null> {
  if (delta === 0) {
    return findCustomerById(customerId, session);
  }
  return CustomerModel.findOneAndUpdate(
    {
      _id: customerId,
      deletedAt: null,
      $expr: { $gte: [{ $add: ['$pointsBalance', delta] }, 0] },
    },
    { $inc: { pointsBalance: delta } },
    { new: true, session: session ?? undefined }
  ).exec();
}

export async function setCustomerTier(
  customerId: string,
  tierId: string,
  session?: ClientSession | null
): Promise<CustomerDocument | null> {
  return CustomerModel.findOneAndUpdate(
    { _id: customerId, deletedAt: null },
    { $set: { tierId } },
    { new: true, session: session ?? undefined }
  ).exec();
}
