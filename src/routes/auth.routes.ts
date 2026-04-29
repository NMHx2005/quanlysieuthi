import { Router } from 'express';
import rateLimit from 'express-rate-limit';

import * as authController from '../controllers/auth.controller';
import { env } from '../config/env';
import { authenticate } from '../middlewares/authenticate';
import { validateBody } from '../middlewares/validateRequest';
import {
  changePasswordSchema,
  loginSchema,
  refreshBodySchema,
  registerSchema,
} from '../validators/auth.schema';

const router = Router();

const authLimiter = rateLimit({
  windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
  max: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
});

router.use(authLimiter);

/**
 * @openapi
 * /auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Register a customer account
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email: { type: string, format: email }
 *               password: { type: string, minLength: 8 }
 *               phone: { type: string }
 *               firstName: { type: string }
 *               lastName: { type: string }
 *     responses:
 *       201:
 *         description: Registered with tokens
 */
router.post('/register', validateBody(registerSchema), authController.register);

/**
 * @openapi
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Login
 */
router.post('/login', validateBody(loginSchema), authController.login);

/**
 * @openapi
 * /auth/refresh:
 *   post:
 *     tags: [Auth]
 *     summary: Rotate refresh token
 */
router.post('/refresh', validateBody(refreshBodySchema), authController.refresh);

/**
 * @openapi
 * /auth/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Invalidate refresh token
 *     security:
 *       - bearerAuth: []
 */
router.post('/logout', authenticate, authController.logout);
/**
 * @openapi
 * /auth/password:
 *   patch:
 *     tags: [Auth]
 *     summary: Change password (invalidates refresh sessions)
 *     security:
 *       - bearerAuth: []
 */
router.patch(
  '/password',
  authenticate,
  validateBody(changePasswordSchema),
  authController.changePassword
);

export const authRouter = router;
