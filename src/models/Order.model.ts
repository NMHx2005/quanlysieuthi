import mongoose, { Schema, type InferSchemaType } from 'mongoose';

export const ORDER_CHANNELS = ['pos', 'online'] as const;
export type OrderChannel = (typeof ORDER_CHANNELS)[number];

export const ORDER_STATUSES = [
  'draft',
  'confirmed',
  'paid',
  'cancelled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
      index: true,
    },
    locationId: {
      type: Schema.Types.ObjectId,
      ref: 'Location',
      required: true,
      index: true,
    },
    channel: {
      type: String,
      enum: ORDER_CHANNELS,
      required: true,
    },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      required: true,
      default: 'draft',
      index: true,
    },
    currency: { type: String, default: 'VND' },
    subtotal: { type: Number, default: 0, min: 0 },
    discountTotal: { type: Number, default: 0, min: 0 },
    grandTotal: { type: Number, default: 0, min: 0 },
    idempotencyKey: { type: String, trim: true, sparse: true, unique: true },
    checkoutIdempotencyKey: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
    },
    loyaltyEarnClientRef: { type: String, trim: true, sparse: true },
  },
  { timestamps: true }
);

orderSchema.index({ locationId: 1, status: 1, createdAt: -1 });

export type OrderDocument = InferSchemaType<typeof orderSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const OrderModel =
  mongoose.models.Order ?? mongoose.model('Order', orderSchema);
