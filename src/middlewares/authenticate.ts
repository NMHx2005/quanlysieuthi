import type { NextFunction, Request, Response } from 'express';

import { permissionsForRole } from '../config/permissions';
import type { Role, UserType } from '../constants/roles';
import { verifyAccessToken } from '../utils/jwt';
import { AppError } from './errorHandler';

export function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    next(new AppError(401, 'Authentication required'));
    return;
  }
  const token = header.slice(7).trim();
  if (!token) {
    next(new AppError(401, 'Authentication required'));
    return;
  }
  try {
    const payload = verifyAccessToken(token);
    const role = payload.role as Role;
    req.user = {
      id: payload.sub,
      email: payload.email,
      role,
      userType: payload.userType as UserType,
      permissions: permissionsForRole(role),
    };
    next();
  } catch {
    next(new AppError(401, 'Invalid or expired token'));
  }
}
