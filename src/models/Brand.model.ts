import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const brandSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, trim: true, lowercase: true, sparse: true, unique: true },
    description: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

brandSchema.index({ name: 1 });
brandSchema.index({ isActive: 1, deletedAt: 1 });

export type BrandDocument = InferSchemaType<typeof brandSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const BrandModel =
  mongoose.models.Brand ?? mongoose.model('Brand', brandSchema);
