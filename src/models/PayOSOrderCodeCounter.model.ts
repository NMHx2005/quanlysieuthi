import mongoose, { Schema } from 'mongoose';

const counterSchema = new Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 0, min: 0 },
  },
  { versionKey: false }
);

export const PayOSOrderCodeCounterModel = mongoose.model(
  'PayOSOrderCodeCounter',
  counterSchema
);

const COUNTER_ID = 'payosOrderCode';

/** Monotonic PayOS `orderCode` (number) per app / channel. */
export async function nextPayosOrderCode(): Promise<number> {
  const doc = await PayOSOrderCodeCounterModel.findOneAndUpdate(
    { _id: COUNTER_ID },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  ).exec();
  const n = doc?.seq ?? 1;
  if (n < 1_000_000) {
    return 1_000_000 + n;
  }
  return n;
}
