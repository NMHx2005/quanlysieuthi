import type { ClientSession } from 'mongoose';

import {
  PaymentTransactionModel,
  type PaymentTransactionDocument,
} from '../models/PaymentTransaction.model';

export async function findTransactionByPayosReference(
  payosReference: string
): Promise<PaymentTransactionDocument | null> {
  return PaymentTransactionModel.findOne({ payosReference }).exec();
}

export async function createTransaction(
  input: Record<string, unknown>,
  session?: ClientSession | null
): Promise<PaymentTransactionDocument> {
  const [doc] = await PaymentTransactionModel.create([input], {
    session: session ?? undefined,
  });
  return doc!;
}

export type ListPaymentTransactionsFilters = {
  from?: Date;
  to?: Date;
  orderNumber?: string;
  payosReference?: string;
  mappedStatus?: string;
  page: number;
  limit: number;
};

export async function listPaymentTransactions(
  filters: ListPaymentTransactionsFilters
): Promise<{ items: PaymentTransactionDocument[]; total: number }> {
  const q: Record<string, unknown> = {};
  if (filters.from || filters.to) {
    q.createdAt = {};
    if (filters.from) {
      (q.createdAt as Record<string, Date>).$gte = filters.from;
    }
    if (filters.to) {
      (q.createdAt as Record<string, Date>).$lte = filters.to;
    }
  }
  if (filters.payosReference) {
    q.payosReference = filters.payosReference.trim();
  }
  if (filters.mappedStatus) {
    q.mappedStatus = filters.mappedStatus;
  }

  if (filters.orderNumber?.trim()) {
    const { OrderModel } = await import('../models/Order.model.js');
    const ord = await OrderModel.findOne({
      orderNumber: filters.orderNumber.trim(),
    })
      .select('_id')
      .lean()
      .exec();
    if (!ord || !('_id' in ord)) {
      return { items: [], total: 0 };
    }
    q.orderId = ord._id as import('mongoose').Types.ObjectId;
  }

  const skip = (filters.page - 1) * filters.limit;
  const [items, total] = await Promise.all([
    PaymentTransactionModel.find(q)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(filters.limit)
      .lean()
      .exec(),
    PaymentTransactionModel.countDocuments(q).exec(),
  ]);

  return {
    items: items as unknown as PaymentTransactionDocument[],
    total,
  };
}
