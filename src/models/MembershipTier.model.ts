import mongoose, { Schema, type InferSchemaType } from 'mongoose';

/**
 * Earn rate: integer points per each **1000 VND** (avoid floating rounding drift).
 * Tier unlock: customer qualifies if lifetimeSpendVnd >= minLifetimeSpendVnd
 * OR pointsBalance >= minLifetimePoints (highest qualifying tier by sortOrder wins).
 */
const membershipTierSchema = new Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: { type: String, required: true, trim: true },
    sortOrder: { type: Number, required: true, index: true },
    minLifetimeSpendVnd: { type: Number, required: true, min: 0, default: 0 },
    minLifetimePoints: { type: Number, required: true, min: 0, default: 0 },
    earnPointsPer1000Vnd: { type: Number, required: true, min: 0 },
    maxEarnPointsPerOrder: { type: Number, min: 0, default: null },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

membershipTierSchema.index({ isActive: 1, deletedAt: 1 });

export type MembershipTierDocument = InferSchemaType<
  typeof membershipTierSchema
> & {
  _id: mongoose.Types.ObjectId;
};

export const MembershipTierModel =
  mongoose.models.MembershipTier ??
  mongoose.model('MembershipTier', membershipTierSchema);
