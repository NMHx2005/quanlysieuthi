import type { Role } from '../constants/roles';
import { AppError } from '../middlewares/errorHandler';
import * as userRepo from '../repositories/user.repository';
import type { UserDocument } from '../models/User.model';
import type { PublicUser } from '../types/user';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';
import { compareSecret, hashSecret } from '../utils/password';
import { logger } from '../utils/logger';

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
};

export type RegisterCustomerInput = {
  email: string;
  password: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
};

function toPublicUser(doc: UserDocument): PublicUser {
  const u = doc as unknown as {
    _id: { toString(): string };
    email: string;
    phone?: string;
    firstName?: string;
    lastName?: string;
    userType: PublicUser['userType'];
    role: Role;
    isActive: boolean;
    createdAt?: Date;
    updatedAt?: Date;
  };
  return {
    id: String(u._id),
    email: u.email,
    phone: u.phone ?? undefined,
    firstName: u.firstName ?? undefined,
    lastName: u.lastName ?? undefined,
    userType: u.userType,
    role: u.role,
    isActive: u.isActive,
    createdAt: (u.createdAt ?? new Date()).toISOString(),
    updatedAt: (u.updatedAt ?? new Date()).toISOString(),
  };
}

async function issueTokensAndPersistRefresh(
  userId: string,
  email: string,
  role: string,
  userType: string
): Promise<AuthTokens> {
  const accessToken = signAccessToken({
    sub: userId,
    email,
    role,
    userType,
  });
  const refreshToken = signRefreshToken(userId);
  const refreshTokenHash = hashSecret(refreshToken);
  await userRepo.updateRefreshTokenHash(userId, refreshTokenHash);
  return { accessToken, refreshToken };
}

export async function registerCustomer(
  input: RegisterCustomerInput
): Promise<{ user: PublicUser } & AuthTokens> {
  const passwordHash = hashSecret(input.password);
  try {
    const user = await userRepo.createUser({
      email: input.email.trim().toLowerCase(),
      passwordHash,
      phone: input.phone?.trim(),
      firstName: input.firstName?.trim(),
      lastName: input.lastName?.trim(),
      userType: 'customer',
      role: 'Customer',
    });
    const tokens = await issueTokensAndPersistRefresh(
      String(user._id),
      user.email,
      user.role,
      user.userType
    );
    return { user: toPublicUser(user), ...tokens };
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      throw new AppError(409, 'Email or phone already registered');
    }
    throw err;
  }
}

export async function login(
  email: string,
  password: string,
  meta?: { requestId?: string; ip?: string }
): Promise<{ user: PublicUser } & AuthTokens> {
  const user = await userRepo.findByEmail(email, { withSecrets: true });
  if (!user?.isActive) {
    logger.warn('login_failed', {
      email,
      reason: 'invalid_credentials',
      ...meta,
    });
    throw new AppError(401, 'Invalid email or password');
  }
  const hash = user.passwordHash as string;
  if (!hash) {
    logger.warn('login_failed', {
      email,
      reason: 'missing_password_hash',
      ...meta,
    });
    throw new AppError(401, 'Invalid email or password');
  }
  if (!compareSecret(password, hash)) {
    logger.warn('login_failed', {
      email,
      reason: 'invalid_credentials',
      ...meta,
    });
    throw new AppError(401, 'Invalid email or password');
  }
  const tokens = await issueTokensAndPersistRefresh(
    String(user._id),
    user.email,
    user.role,
    user.userType
  );
  return { user: toPublicUser(user), ...tokens };
}

export async function refresh(refreshToken: string): Promise<AuthTokens> {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError(401, 'Invalid or expired refresh token');
  }
  const user = await userRepo.findById(payload.sub, { withSecrets: true });
  if (
    !user?.refreshTokenHash ||
    !user.isActive ||
    !compareSecret(refreshToken, user.refreshTokenHash as string)
  ) {
    throw new AppError(401, 'Invalid or expired refresh token');
  }
  return issueTokensAndPersistRefresh(
    String(user._id),
    user.email,
    user.role,
    user.userType
  );
}

export async function logout(userId: string): Promise<void> {
  await userRepo.updateRefreshTokenHash(userId, null);
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = await userRepo.findById(userId, { withSecrets: true });
  if (!user?.passwordHash) {
    throw new AppError(404, 'User not found');
  }
  if (!compareSecret(currentPassword, user.passwordHash as string)) {
    throw new AppError(400, 'Current password is incorrect');
  }
  await userRepo.updatePasswordHash(userId, hashSecret(newPassword));
  await userRepo.updateRefreshTokenHash(userId, null);
}

export { toPublicUser };
