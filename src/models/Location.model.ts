import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const locationSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

locationSchema.index({ isActive: 1, deletedAt: 1 });

export type LocationDocument = InferSchemaType<typeof locationSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const LocationModel =
  mongoose.models.Location ?? mongoose.model('Location', locationSchema);
