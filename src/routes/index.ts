import { Router } from 'express';
import mongoose from 'mongoose';

import { AppError } from '../middlewares/errorHandler';
import { sendSuccess } from '../utils/response';
import { aiRouter } from './ai.routes';
import { authRouter } from './auth.routes';
import { brandRouter } from './brand.routes';
import { categoryRouter } from './category.routes';
import { customerRouter } from './customer.routes';
import { inventoryRouter } from './inventory.routes';
import { locationRouter } from './location.routes';
import { membershipTierRouter } from './membershipTier.routes';
import { orderRouter } from './order.routes';
import { paymentRouter } from './payment.routes';
import { productRouter } from './product.routes';
import { promotionRouter } from './promotion.routes';
import { supplierRouter } from './supplier.routes';
import { userRouter } from './user.routes';

const router = Router();

/**
 * @openapi
 * /webhooks/payos:
 *   post:
 *     summary: PayOS payment webhook (use raw JSON body; verified via checksum)
 *     tags: [Webhooks]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             description: PayOS WebhookType envelope (code, data, signature)
 *     responses:
 *       200:
 *         description: Processed or duplicate (idempotent)
 *       401:
 *         description: Invalid signature
 *       503:
 *         description: PayOS not configured on server
 */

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

router.use('/ai', aiRouter);
router.use('/auth', authRouter);
router.use('/users', userRouter);
router.use('/brands', brandRouter);
router.use('/categories', categoryRouter);
router.use('/suppliers', supplierRouter);
router.use('/products', productRouter);
router.use('/locations', locationRouter);
router.use('/inventory', inventoryRouter);
router.use('/customers', customerRouter);
router.use('/membership-tiers', membershipTierRouter);
router.use('/promotions', promotionRouter);
router.use('/orders', orderRouter);
router.use('/payments', paymentRouter);

export { router as apiRouter };
