import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const productSchema = new Schema(
  {
    sku: { type: String, required: true, unique: true, trim: true, uppercase: true },
    barcode: { type: String, trim: true, sparse: true, unique: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    listPrice: { type: Number, required: true, min: 0 },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true,
    },
    brandId: {
      type: Schema.Types.ObjectId,
      ref: 'Brand',
      default: null,
      index: true,
    },
    supplierId: {
      type: Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null,
      index: true,
    },
    isActive: { type: Boolean, default: true },
    imageUrls: { type: [String], default: [] },
    /** Default reorder / low-stock threshold (units); copied to Stock.reorderPoint on first receipt if Stock has none. */
    defaultReorderPoint: { type: Number, min: 0, default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

productSchema.index({ categoryId: 1, isActive: 1, deletedAt: 1 });
productSchema.index({ brandId: 1, isActive: 1, deletedAt: 1 });

export type ProductDocument = InferSchemaType<typeof productSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ProductModel =
  mongoose.models.Product ?? mongoose.model('Product', productSchema);
