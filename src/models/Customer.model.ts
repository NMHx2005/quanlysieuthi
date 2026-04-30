import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const customerSchema = new Schema(
  {
    email: { type: String, trim: true, lowercase: true, sparse: true, unique: true },
    phone: { type: String, trim: true, sparse: true, unique: true },
    firstName: { type: String, trim: true },
    lastName: { type: String, trim: true },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      sparse: true,
      unique: true,
    },
    tierId: {
      type: Schema.Types.ObjectId,
      ref: 'MembershipTier',
      required: true,
      index: true,
    },
    pointsBalance: { type: Number, required: true, min: 0, default: 0 },
    lifetimeSpendVnd: { type: Number, required: true, min: 0, default: 0 },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

customerSchema.index({ tierId: 1, deletedAt: 1 });
customerSchema.index({ deletedAt: 1, createdAt: -1 });

export type CustomerDocument = InferSchemaType<typeof customerSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const CustomerModel =
  mongoose.models.Customer ?? mongoose.model('Customer', customerSchema);
