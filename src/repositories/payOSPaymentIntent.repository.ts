import type { ClientSession } from 'mongoose';

import {
  PayOSPaymentIntentModel,
  type PayOSPaymentIntentDocument,
} from '../models/PayOSPaymentIntent.model';

export async function createIntent(
  input: Record<string, unknown>,
  session?: ClientSession | null
): Promise<PayOSPaymentIntentDocument> {
  const [doc] = await PayOSPaymentIntentModel.create([input], {
    session: session ?? undefined,
  });
  return doc!;
}

export async function findIntentByPayosOrderCode(
  payosOrderCode: number
): Promise<PayOSPaymentIntentDocument | null> {
  return PayOSPaymentIntentModel.findOne({ payosOrderCode }).exec();
}

export async function updateIntentByOrderCode(
  payosOrderCode: number,
  patch: Record<string, unknown>,
  session?: ClientSession | null
): Promise<PayOSPaymentIntentDocument | null> {
  return PayOSPaymentIntentModel.findOneAndUpdate(
    { payosOrderCode },
    { $set: patch },
    { new: true, session: session ?? undefined }
  ).exec();
}
