import { Router } from 'express';

import * as orderController from '../controllers/order.controller';
import { Permission } from '../config/permissions';
import { authenticate } from '../middlewares/authenticate';
import { requirePermissions } from '../middlewares/authorize';
import { attachIdempotencyKey } from '../middlewares/idempotency';
import { resumeOrderCreateIfIdempotent } from '../middlewares/orderIdempotency';
import {
  validateBody,
  validateParams,
} from '../middlewares/validateRequest';
import {
  checkoutBodySchema,
  createOrderBodySchema,
  orderIdParamsSchema,
  orderPreviewBodySchema,
} from '../validators/order.schema';

const router = Router();

router.use(authenticate);
router.use(attachIdempotencyKey);

router.post(
  '/preview',
  requirePermissions(Permission.ORDERS_READ),
  validateBody(orderPreviewBodySchema),
  orderController.previewOrder
);

router.post(
  '/',
  requirePermissions(Permission.ORDERS_WRITE),
  resumeOrderCreateIfIdempotent,
  validateBody(createOrderBodySchema),
  orderController.createOrder
);

router.get(
  '/:orderId',
  requirePermissions(Permission.ORDERS_READ),
  validateParams(orderIdParamsSchema),
  orderController.getOrder
);

router.post(
  '/:orderId/checkout',
  requirePermissions(Permission.ORDERS_WRITE),
  validateParams(orderIdParamsSchema),
  validateBody(checkoutBodySchema),
  orderController.checkoutOrder
);

router.post(
  '/:orderId/mark-paid',
  requirePermissions(Permission.ORDERS_WRITE),
  validateParams(orderIdParamsSchema),
  orderController.markPaid
);

/**
 * @openapi
 * /orders/{orderId}/payments:
 *   post:
 *     summary: Create PayOS payment link (QR / checkout URL)
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Payment link created
 *       409:
 *         description: Order not eligible (not online / not confirmed)
 */
router.post(
  '/:orderId/payments',
  requirePermissions(Permission.ORDERS_WRITE),
  validateParams(orderIdParamsSchema),
  orderController.createPayosPayment
);

export const orderRouter = router;
