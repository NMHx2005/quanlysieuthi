import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const stockSchema = new Schema(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    locationId: {
      type: Schema.Types.ObjectId,
      ref: 'Location',
      required: true,
      index: true,
    },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    /** Low-stock alert threshold for this product at this location (optional override). */
    reorderPoint: { type: Number, min: 0, default: null },
  },
  { timestamps: true }
);

stockSchema.index({ productId: 1, locationId: 1 }, { unique: true });
stockSchema.index({ locationId: 1, quantity: 1 });

export type StockDocument = InferSchemaType<typeof stockSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const StockModel =
  mongoose.models.Stock ?? mongoose.model('Stock', stockSchema);
