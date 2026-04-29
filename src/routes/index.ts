import { Router } from 'express';
import mongoose from 'mongoose';

import { AppError } from '../middlewares/errorHandler';
import { sendSuccess } from '../utils/response';
import { authRouter } from './auth.routes';
import { userRouter } from './user.routes';

const router = Router();

/**
 * @openapi
 * /health:
 *   get:
 *     summary: Health check
 *     tags: [System]
 *     responses:
 *       200:
 *         description: Service is running
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     status:
 *                       type: string
 *                     uptime:
 *                       type: number
 *                     db:
 *                       type: integer
 *                       description: Mongoose readyState (0=disconnected ... 1=connected)
 *                 message:
 *                   type: string
 *                 error:
 *                   type: null
 */
router.get('/health', (_req, res) => {
  sendSuccess(
    res,
    200,
    {
      status: 'ok',
      uptime: process.uptime(),
      db: mongoose.connection.readyState,
    },
    'OK'
  );
});

if (process.env.NODE_ENV === 'test') {
  router.get('/__error-envelope', (_req, _res, next) => {
    next(new AppError(400, 'Envelope test'));
  });
}

router.use('/auth', authRouter);
router.use('/users', userRouter);

export { router as apiRouter };
