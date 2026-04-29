import type { NextFunction, Request, Response } from 'express';

import type { PermissionString } from '../config/permissions';
import type { Role } from '../constants/roles';
import { AppError } from './errorHandler';

export function requireRoles(...allowed: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required'));
      return;
    }
    if (!allowed.includes(req.user.role)) {
      next(new AppError(403, 'Insufficient permissions'));
      return;
    }
    next();
  };
}

export function requirePermissions(...required: PermissionString[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required'));
      return;
    }
    const ok = required.every((p) => req.user!.permissions.includes(p));
    if (!ok) {
      next(new AppError(403, 'Insufficient permissions'));
      return;
    }
    next();
  };
}
