import type { ClientSession } from 'mongoose';

import type { Role, UserType } from '../constants/roles';
import { UserModel, type UserDocument } from '../models/User.model';

export type CreateUserInput = {
  email: string;
  passwordHash: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  userType: UserType;
  role: Role;
};

export async function createUser(
  input: CreateUserInput,
  session?: ClientSession
): Promise<UserDocument> {
  const docs = await UserModel.create([input], { session });
  return docs[0]!;
}

export async function findByEmail(
  email: string,
  options: { withSecrets?: boolean } = {}
): Promise<UserDocument | null> {
  let q = UserModel.findOne({ email: email.toLowerCase(), deletedAt: null });
  if (options.withSecrets) {
    q = q.select('+passwordHash +refreshTokenHash');
  }
  return q.exec();
}

export async function findById(
  id: string,
  options: { withSecrets?: boolean } = {}
): Promise<UserDocument | null> {
  let q = UserModel.findOne({ _id: id, deletedAt: null });
  if (options.withSecrets) {
    q = q.select('+passwordHash +refreshTokenHash');
  }
  return q.exec();
}

export async function updateRefreshTokenHash(
  userId: string,
  hash: string | null
): Promise<void> {
  await UserModel.updateOne(
    { _id: userId },
    { $set: { refreshTokenHash: hash } }
  ).exec();
}

export async function updatePasswordHash(
  userId: string,
  passwordHash: string
): Promise<void> {
  await UserModel.updateOne({ _id: userId }, { $set: { passwordHash } }).exec();
}

export async function updateUserById(
  userId: string,
  patch: Partial<{
    firstName: string;
    lastName: string;
    phone: string;
    role: Role;
    isActive: boolean;
  }>
): Promise<UserDocument | null> {
  return UserModel.findOneAndUpdate(
    { _id: userId, deletedAt: null },
    { $set: patch },
    { new: true }
  ).exec();
}

export async function listUsers(options: {
  skip: number;
  limit: number;
}): Promise<{ items: UserDocument[]; total: number }> {
  const filter = { deletedAt: null };
  const [items, total] = await Promise.all([
    UserModel.find(filter).skip(options.skip).limit(options.limit).exec(),
    UserModel.countDocuments(filter).exec(),
  ]);
  return { items, total };
}
