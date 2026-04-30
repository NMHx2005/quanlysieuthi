import mongoose, { Schema, type InferSchemaType } from 'mongoose';

export const PAYOS_INTENT_STATUSES = [
  'pending',
  'paid',
  'cancelled',
] as const;
export type PayosIntentStatus = (typeof PAYOS_INTENT_STATUSES)[number];

const payosPaymentIntentSchema = new Schema(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true,
    },
    payosOrderCode: {
      type: Number,
      required: true,
      unique: true,
      index: true,
    },
    amountVnd: { type: Number, required: true, min: 0 },
    paymentLinkId: { type: String, trim: true, default: null },
    checkoutUrl: { type: String, trim: true, default: null },
    status: {
      type: String,
      enum: PAYOS_INTENT_STATUSES,
      default: 'pending',
      index: true,
    },
  },
  { timestamps: true }
);

export type PayOSPaymentIntentDocument = InferSchemaType<
  typeof payosPaymentIntentSchema
> & { _id: mongoose.Types.ObjectId };

export const PayOSPaymentIntentModel = mongoose.model(
  'PayOSPaymentIntent',
  payosPaymentIntentSchema
);
