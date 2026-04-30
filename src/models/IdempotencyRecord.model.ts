import mongoose, { Schema, type InferSchemaType } from 'mongoose';

export const IDEMPOTENCY_OPERATIONS = ['order_create', 'checkout'] as const;
export type IdempotencyOperation = (typeof IDEMPOTENCY_OPERATIONS)[number];

const idempotencyRecordSchema = new Schema(
  {
    key: { type: String, required: true, trim: true },
    operation: {
      type: String,
      enum: IDEMPOTENCY_OPERATIONS,
      required: true,
    },
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
  },
  { timestamps: true }
);

idempotencyRecordSchema.index(
  { key: 1, operation: 1 },
  { unique: true }
);

export type IdempotencyRecordDocument = InferSchemaType<
  typeof idempotencyRecordSchema
> & {
  _id: mongoose.Types.ObjectId;
};

export const IdempotencyRecordModel =
  mongoose.models.IdempotencyRecord ??
  mongoose.model('IdempotencyRecord', idempotencyRecordSchema);
