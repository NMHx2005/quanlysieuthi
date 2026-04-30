import mongoose, { Schema, type InferSchemaType } from 'mongoose';

export const LOYALTY_ENTRY_TYPES = [
  'earn',
  'redeem',
  'adjust',
  'tier_bonus',
] as const;

export type LoyaltyEntryType = (typeof LOYALTY_ENTRY_TYPES)[number];

const loyaltyLedgerSchema = new Schema(
  {
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    entryType: {
      type: String,
      enum: LOYALTY_ENTRY_TYPES,
      required: true,
      index: true,
    },
    deltaPoints: { type: Number, required: true },
    balanceBefore: { type: Number, required: true, min: 0 },
    balanceAfter: { type: Number, required: true, min: 0 },
    note: { type: String, trim: true, maxLength: 2000 },
    clientReferenceId: { type: String, trim: true, sparse: true, unique: true },
    orderId: { type: Schema.Types.ObjectId, default: null },
    paymentId: { type: String, trim: true, default: null },
    performedByUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

loyaltyLedgerSchema.index({ customerId: 1, createdAt: -1 });

export type LoyaltyLedgerDocument = InferSchemaType<
  typeof loyaltyLedgerSchema
> & {
  _id: mongoose.Types.ObjectId;
};

export const LoyaltyLedgerModel =
  mongoose.models.LoyaltyLedger ??
  mongoose.model('LoyaltyLedger', loyaltyLedgerSchema);
