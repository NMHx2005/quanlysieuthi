import { Router } from 'express';

import { Permission } from '../config/permissions';
import * as userController from '../controllers/user.controller';
import { authenticate } from '../middlewares/authenticate';
import { requirePermissions, requireRoles } from '../middlewares/authorize';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/validateRequest';
import {
  adminUpdateUserSchema,
  createInternalUserSchema,
  listUsersQuerySchema,
  updateProfileSchema,
  updateUserParamsSchema,
} from '../validators/user.schema';

const router = Router();

/**
 * @openapi
 * /users/me:
 *   get:
 *     tags: [Users]
 *     summary: Current user profile
 *     security:
 *       - bearerAuth: []
 */
router.get('/me', authenticate, userController.getMe);
router.patch(
  '/me',
  authenticate,
  validateBody(updateProfileSchema),
  userController.patchMe
);

/**
 * @openapi
 * /users/admin/report:
 *   get:
 *     tags: [Users]
 *     summary: Admin-only report (RBAC)
 *     security:
 *       - bearerAuth: []
 */
router.get(
  '/admin/report',
  authenticate,
  requireRoles('Admin'),
  userController.adminReport
);

router.get(
  '/',
  authenticate,
  requirePermissions(Permission.USERS_READ),
  requireRoles('Admin', 'Manager'),
  validateQuery(listUsersQuerySchema),
  userController.listUsers
);

router.post(
  '/',
  authenticate,
  requirePermissions(Permission.USERS_CREATE_INTERNAL),
  requireRoles('Admin', 'Manager'),
  validateBody(createInternalUserSchema),
  userController.createInternalUser
);

router.patch(
  '/:userId',
  authenticate,
  requirePermissions(Permission.USERS_WRITE),
  validateParams(updateUserParamsSchema),
  validateBody(adminUpdateUserSchema),
  userController.updateUser
);

export const userRouter = router;
