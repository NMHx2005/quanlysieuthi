import type { ClientSession } from 'mongoose';

import { OrderLineModel, type OrderLineDocument } from '../models/OrderLine.model';

export async function createOrderLines(
  inputs: Record<string, unknown>[],
  session?: ClientSession | null
): Promise<OrderLineDocument[]> {
  if (inputs.length === 0) {
    return [];
  }
  return OrderLineModel.insertMany(inputs, {
    session: session ?? undefined,
  }) as Promise<OrderLineDocument[]>;
}

export async function listLinesByOrderId(
  orderId: string,
  session?: ClientSession | null
): Promise<OrderLineDocument[]> {
  return OrderLineModel.find({ orderId })
    .session(session ?? null)
    .exec();
}

export async function deleteLinesByOrderId(
  orderId: string,
  session?: ClientSession | null
): Promise<void> {
  await OrderLineModel.deleteMany({ orderId }).session(session ?? null).exec();
}
