import type { ClientSession } from 'mongoose';

import { OrderModel, type OrderDocument } from '../models/Order.model';

export async function createOrder(
  input: Record<string, unknown>,
  session?: ClientSession | null
): Promise<OrderDocument> {
  const docs = await OrderModel.create([input], { session: session ?? undefined });
  return docs[0]!;
}

export async function findOrderById(
  id: string,
  session?: ClientSession | null
): Promise<OrderDocument | null> {
  return OrderModel.findById(id).session(session ?? null).exec();
}

export async function findOrderByIdempotencyKey(
  key: string
): Promise<OrderDocument | null> {
  return OrderModel.findOne({ idempotencyKey: key }).exec();
}

export async function updateOrderById(
  id: string,
  patch: Record<string, unknown>,
  session?: ClientSession | null
): Promise<OrderDocument | null> {
  return OrderModel.findOneAndUpdate(
    { _id: id },
    { $set: patch },
    { new: true, session: session ?? undefined }
  ).exec();
}
