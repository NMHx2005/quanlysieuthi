import type { Role } from '../constants/roles';
import { ROLES } from '../constants/roles';
import { canAssignRole, Permission } from '../config/permissions';
import { AppError } from '../middlewares/errorHandler';
import type { UserDocument } from '../models/User.model';
import * as userRepo from '../repositories/user.repository';
import type { PublicUser } from '../types/user';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';
import { hashSecret } from '../utils/password';
import { logger } from '../utils/logger';
import { toPublicUser } from './auth.service';

export async function getProfile(userId: string): Promise<PublicUser> {
  const user = await userRepo.findById(userId);
  if (!user) {
    throw new AppError(404, 'User not found');
  }
  return toPublicUser(user as UserDocument);
}

export async function updateOwnProfile(
  userId: string,
  patch: Partial<{ firstName: string; lastName: string; phone: string }>
): Promise<PublicUser> {
  const updated = await userRepo.updateUserById(userId, patch);
  if (!updated) {
    throw new AppError(404, 'User not found');
  }
  return toPublicUser(updated as UserDocument);
}

export type CreateInternalUserInput = {
  email: string;
  password: string;
  role: Role;
  firstName?: string;
  lastName?: string;
  phone?: string;
};

export async function createInternalUser(
  actorRole: Role,
  input: CreateInternalUserInput
): Promise<PublicUser> {
  if (!canAssignRole(actorRole, input.role)) {
    throw new AppError(403, 'You cannot create a user with this role');
  }
  if (input.role === 'Customer') {
    throw new AppError(400, 'Use public registration for customer accounts');
  }
  const passwordHash = hashSecret(input.password);
  try {
    const user = await userRepo.createUser({
      email: input.email.trim().toLowerCase(),
      passwordHash,
      phone: input.phone?.trim(),
      firstName: input.firstName?.trim(),
      lastName: input.lastName?.trim(),
      userType: 'internal',
      role: input.role,
    });
    return toPublicUser(user);
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      throw new AppError(409, 'Email or phone already registered');
    }
    throw err;
  }
}

export async function listUsers(
  page: number,
  limit: number
): Promise<{ items: PublicUser[]; total: number; page: number; limit: number }> {
  const skip = (page - 1) * limit;
  const { items, total } = await userRepo.listUsers({ skip, limit });
  return {
    items: items.map((u) => toPublicUser(u as UserDocument)),
    total,
    page,
    limit,
  };
}

export type AdminUpdateUserInput = Partial<{
  firstName: string;
  lastName: string;
  phone: string;
  role: Role;
  isActive: boolean;
}>;

export async function updateUserAsAdmin(
  actorRole: Role,
  actorPermissions: string[],
  targetUserId: string,
  patch: AdminUpdateUserInput
): Promise<PublicUser> {
  if (patch.role !== undefined) {
    if (!actorPermissions.includes(Permission.ROLES_ASSIGN)) {
      throw new AppError(403, 'Cannot change roles');
    }
    if (!canAssignRole(actorRole, patch.role)) {
      throw new AppError(403, 'You cannot assign this role');
    }
    if (!ROLES.includes(patch.role)) {
      throw new AppError(400, 'Invalid role');
    }
  }
  const updated = await userRepo.updateUserById(targetUserId, patch);
  if (!updated) {
    throw new AppError(404, 'User not found');
  }
  if (patch.role !== undefined) {
    logger.info('user_role_updated', {
      targetUserId,
      newRole: patch.role,
    });
  }
  return toPublicUser(updated as UserDocument);
}
