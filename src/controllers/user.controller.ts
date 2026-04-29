import type { Request, Response } from 'express';

import * as userService from '../services/user.service';
import { sendSuccess } from '../utils/response';
import { asyncHandler } from '../utils/asyncHandler';

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  const user = await userService.getProfile(req.user!.id);
  sendSuccess(res, 200, { user });
});

export const patchMe = asyncHandler(async (req: Request, res: Response) => {
  const user = await userService.updateOwnProfile(req.user!.id, req.body);
  sendSuccess(res, 200, { user }, 'Profile updated');
});

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = req.query as unknown as {
    page: number;
    limit: number;
  };
  const result = await userService.listUsers(page, limit);
  sendSuccess(res, 200, result);
});

export const createInternalUser = asyncHandler(
  async (req: Request, res: Response) => {
    const user = await userService.createInternalUser(req.user!.role, req.body);
    sendSuccess(res, 201, { user }, 'User created');
  }
);

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const { userId } = req.params as { userId: string };
  const user = await userService.updateUserAsAdmin(
    req.user!.role,
    req.user!.permissions,
    userId,
    req.body
  );
  sendSuccess(res, 200, { user }, 'User updated');
});

/** Admin-only route (RBAC smoke test). */
export const adminReport = asyncHandler(async (_req: Request, res: Response) => {
  sendSuccess(res, 200, { scope: 'admin', report: 'ok' });
});
