import mongoose, { Schema, type InferSchemaType } from 'mongoose';

export const PAYMENT_TXN_STATUSES = [
  'paid',
  'failed',
  'ignored',
] as const;
export type PaymentTransactionMappedStatus =
  (typeof PAYMENT_TXN_STATUSES)[number];

const paymentTransactionSchema = new Schema(
  {
    payosReference: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true,
    },
    payosOrderCode: { type: Number, required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'VND' },
    mappedStatus: {
      type: String,
      enum: PAYMENT_TXN_STATUSES,
      required: true,
      index: true,
    },
    payosCode: { type: String, trim: true, default: null },
    payosDesc: { type: String, trim: true, default: null },
    paymentLinkId: { type: String, trim: true, default: null },
    /** Minimal fields for audit / reconcile (no secrets). */
    rawPayloadMin: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

paymentTransactionSchema.index({ createdAt: -1 });
paymentTransactionSchema.index({ orderId: 1, createdAt: -1 });

export type PaymentTransactionDocument = InferSchemaType<
  typeof paymentTransactionSchema
> & { _id: mongoose.Types.ObjectId };

export const PaymentTransactionModel = mongoose.model(
  'PaymentTransaction',
  paymentTransactionSchema
);
