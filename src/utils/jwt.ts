import jwt, { type SignOptions } from 'jsonwebtoken';

import { env } from '../config/env';

export type AccessTokenPayload = {
  sub: string;
  email: string;
  role: string;
  userType: string;
};

type RefreshTokenPayload = jwt.JwtPayload & {
  sub: string;
  typ: 'refresh';
};

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  } as SignOptions);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET);
  if (
    typeof decoded !== 'object' ||
    decoded === null ||
    typeof (decoded as AccessTokenPayload).sub !== 'string' ||
    typeof (decoded as AccessTokenPayload).email !== 'string'
  ) {
    throw new Error('Invalid access token payload');
  }
  return decoded as AccessTokenPayload;
}

export function signRefreshToken(userId: string): string {
  const payload: RefreshTokenPayload = {
    sub: userId,
    typ: 'refresh',
  };
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN,
  } as SignOptions);
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET);
  if (
    typeof decoded !== 'object' ||
    decoded === null ||
    (decoded as jwt.JwtPayload).typ !== 'refresh' ||
    typeof (decoded as jwt.JwtPayload).sub !== 'string'
  ) {
    throw new Error('Invalid refresh token');
  }
  return decoded as RefreshTokenPayload;
}
