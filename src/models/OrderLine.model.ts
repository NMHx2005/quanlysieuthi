import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const orderLineSchema = new Schema(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true,
    },
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    quantity: { type: Number, required: true, min: 1 },
    unitPriceSnapshot: { type: Number, default: null, min: 0 },
    lineDiscount: { type: Number, default: 0, min: 0 },
    lineTotal: { type: Number, default: null, min: 0 },
    appliedPromotionIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Promotion' }],
      default: [],
    },
    productNameSnapshot: { type: String, trim: true, default: null },
  },
  { timestamps: true }
);

orderLineSchema.index({ orderId: 1, productId: 1 });

export type OrderLineDocument = InferSchemaType<typeof orderLineSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const OrderLineModel =
  mongoose.models.OrderLine ?? mongoose.model('OrderLine', orderLineSchema);
