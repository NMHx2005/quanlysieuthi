import { Router } from 'express';

import { Permission } from '../config/permissions';
import * as paymentController from '../controllers/payment.controller';
import { authenticate } from '../middlewares/authenticate';
import { requirePermissions } from '../middlewares/authorize';
import { validateQuery } from '../middlewares/validateRequest';
import { listPaymentTransactionsQuerySchema } from '../validators/payment.schema';

const router = Router();

router.use(authenticate);

/**
 * @openapi
 * /payments/transactions:
 *   get:
 *     summary: List PayOS payment webhook transactions (audit / reconcile)
 *     tags: [Payments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *       - in: query
 *         name: orderNumber
 *         schema:
 *           type: string
 *       - in: query
 *         name: payosReference
 *         schema:
 *           type: string
 *       - in: query
 *         name: mappedStatus
 *         schema:
 *           type: string
 *           enum: [paid, failed, ignored]
 *     responses:
 *       200:
 *         description: Paginated transactions
 */
router.get(
  '/transactions',
  requirePermissions(Permission.PAYMENTS_READ),
  validateQuery(listPaymentTransactionsQuerySchema),
  paymentController.listPaymentTransactions
);

export const paymentRouter = router;
