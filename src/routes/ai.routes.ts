import { Router } from 'express';
import rateLimit from 'express-rate-limit';

import * as aiController from '../controllers/ai.controller';
import { env } from '../config/env';
import { Permission } from '../config/permissions';
import { authenticate } from '../middlewares/authenticate';
import { requirePermissions } from '../middlewares/authorize';
import { validateBody } from '../middlewares/validateRequest';
import { advisorChatBodySchema } from '../validators/ai.schema';

const router = Router();

const aiChatLimiter = rateLimit({
  windowMs: env.AI_RATE_LIMIT_WINDOW_MS,
  max: env.AI_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * @openapi
 * /ai/chat:
 *   post:
 *     summary: AI customer advisor chat
 *     description: Stateless chat; server injects active product catalog (optional contextQuery). Requires Groq API key on server.
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [messages]
 *             properties:
 *               messages:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [role, content]
 *                   properties:
 *                     role:
 *                       type: string
 *                       enum: [user, assistant]
 *                     content:
 *                       type: string
 *               contextQuery:
 *                 type: string
 *                 description: Optional search phrase to narrow catalog snapshot
 *     responses:
 *       200:
 *         description: Assistant reply
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Missing ai:advisor_use permission
 *       429:
 *         description: AI rate limit (provider or local limiter)
 *       502:
 *         description: Provider error
 *       503:
 *         description: AI not configured (missing GROQ_API_KEY)
 */
router.post(
  '/chat',
  aiChatLimiter,
  authenticate,
  requirePermissions(Permission.AI_ADVISOR_USE),
  validateBody(advisorChatBodySchema),
  aiController.postAdvisorChat
);

export { router as aiRouter };
