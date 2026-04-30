import mongoose, { Schema, type InferSchemaType } from 'mongoose';

export const PROMOTION_SCOPES = ['product', 'category'] as const;
export type PromotionScope = (typeof PROMOTION_SCOPES)[number];

const promotionSchema = new Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: { type: String, required: true, trim: true },
    scope: {
      type: String,
      enum: PROMOTION_SCOPES,
      required: true,
      index: true,
    },
    targetId: {
      type: Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    percentOff: { type: Number, required: true, min: 0, max: 100 },
    /** Higher runs first within the same scope tier (product vs category). */
    priority: { type: Number, default: 0, index: true },
    stackable: { type: Boolean, default: false },
    startsAt: { type: Date, required: true, index: true },
    endsAt: { type: Date, required: true, index: true },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

promotionSchema.index({ isActive: 1, deletedAt: 1, startsAt: 1, endsAt: 1 });

export type PromotionDocument = InferSchemaType<typeof promotionSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const PromotionModel =
  mongoose.models.Promotion ?? mongoose.model('Promotion', promotionSchema);
