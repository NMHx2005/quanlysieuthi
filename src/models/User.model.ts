import mongoose, { Schema, type InferSchemaType } from 'mongoose';

import { ROLES, USER_TYPES, type Role, type UserType } from '../constants/roles';

const userSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
    },
    passwordHash: { type: String, required: true, select: false },
    firstName: { type: String, trim: true },
    lastName: { type: String, trim: true },
    userType: {
      type: String,
      enum: USER_TYPES,
      required: true,
    },
    role: {
      type: String,
      enum: ROLES,
      required: true,
    },
    isActive: { type: Boolean, default: true },
    refreshTokenHash: { type: String, select: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export type UserDocument = InferSchemaType<typeof userSchema> & {
  _id: mongoose.Types.ObjectId;
};

export type UserPlain = {
  id: string;
  email: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  userType: UserType;
  role: Role;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export const UserModel =
  mongoose.models.User ?? mongoose.model('User', userSchema);
