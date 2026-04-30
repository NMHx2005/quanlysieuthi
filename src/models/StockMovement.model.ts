import mongoose, { Schema, type InferSchemaType } from 'mongoose';

export const MOVEMENT_TYPES = [
  'receipt',
  'issue',
  'sale_issue',
  'adjustment',
  'stocktake',
] as const;

export type MovementType = (typeof MOVEMENT_TYPES)[number];

const stockMovementSchema = new Schema(
  {
    movementType: {
      type: String,
      enum: MOVEMENT_TYPES,
      required: true,
      index: true,
    },
    /** Signed change: receipt/adjustment positive or negative; issue stored as negative delta. */
    deltaQty: { type: Number, required: true },
    quantityBefore: { type: Number, required: true, min: 0 },
    quantityAfter: { type: Number, required: true, min: 0 },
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
    /** Idempotency key from client (POS). Unique when present. */
    clientReferenceId: { type: String, trim: true, sparse: true, unique: true },
    note: { type: String, trim: true, maxLength: 2000 },
    performedByUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

stockMovementSchema.index({ createdAt: -1 });
stockMovementSchema.index({ locationId: 1, createdAt: -1 });

export type StockMovementDocument = InferSchemaType<
  typeof stockMovementSchema
> & {
  _id: mongoose.Types.ObjectId;
};

export const StockMovementModel =
  mongoose.models.StockMovement ??
  mongoose.model('StockMovement', stockMovementSchema);
