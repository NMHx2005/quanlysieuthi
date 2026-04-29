import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const supplierSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    contactName: { type: String, trim: true },
    phone: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    address: { type: String, trim: true },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
    notes: { type: String, trim: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

supplierSchema.index({ status: 1, deletedAt: 1 });
supplierSchema.index({ name: 1 });

export type SupplierDocument = InferSchemaType<typeof supplierSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const SupplierModel =
  mongoose.models.Supplier ?? mongoose.model('Supplier', supplierSchema);
