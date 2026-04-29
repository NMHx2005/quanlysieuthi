import type { Request, Response } from 'express';

import * as authService from '../services/auth.service';
import { sendSuccess } from '../utils/response';
import { asyncHandler } from '../utils/asyncHandler';

export const register = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.registerCustomer(req.body);
  sendSuccess(
    res,
    201,
    {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    },
    'Registered successfully'
  );
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.login(req.body.email, req.body.password, {
    requestId: req.requestId,
    ip: req.ip,
  });
  sendSuccess(res, 200, {
    user: result.user,
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
  });
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const tokens = await authService.refresh(req.body.refreshToken);
  sendSuccess(res, 200, tokens);
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  await authService.logout(userId);
  sendSuccess(res, 200, undefined, 'Logged out');
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  await authService.changePassword(
    req.user!.id,
    req.body.currentPassword,
    req.body.newPassword
  );
  sendSuccess(res, 200, undefined, 'Password updated');
});
