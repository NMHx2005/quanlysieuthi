import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';

import * as customerController from '../controllers/customer.controller';
import { Permission } from '../config/permissions';
import { authenticate } from '../middlewares/authenticate';
import { requirePermissions, requireRoles } from '../middlewares/authorize';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/validateRequest';
import {
  createCustomerSchema,
  customerIdParamsSchema,
  listCustomerQuerySchema,
  listLedgerQuerySchema,
  updateCustomerSchema,
} from '../validators/customer.schema';
import {
  adjustPointsBodySchema,
  earnPointsBodySchema,
  redeemPointsBodySchema,
} from '../validators/loyalty.schema';

const router = Router();

router.use(authenticate);

function staffOrCustomerThenStaffPermission(
  permission: (typeof Permission)[keyof typeof Permission]
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.user?.role === 'Customer') {
      next();
      return;
    }
    requirePermissions(permission)(req, res, next);
  };
}

/** App customer redeems with loyalty:read; staff uses loyalty:write. */
function redeemPermissionMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (req.user?.role === 'Customer') {
    requirePermissions(Permission.LOYALTY_READ)(req, res, next);
    return;
  }
  requirePermissions(Permission.LOYALTY_WRITE)(req, res, next);
}

router.get(
  '/me',
  requireRoles('Customer'),
  customerController.getMyCustomer
);

router.get(
  '/',
  requirePermissions(Permission.CUSTOMERS_READ),
  validateQuery(listCustomerQuerySchema),
  customerController.listCustomers
);

router.post(
  '/',
  requirePermissions(Permission.CUSTOMERS_WRITE),
  validateBody(createCustomerSchema),
  customerController.createCustomer
);

router.get(
  '/:customerId/loyalty',
  staffOrCustomerThenStaffPermission(Permission.LOYALTY_READ),
  validateParams(customerIdParamsSchema),
  customerController.getLoyaltySummary
);

router.get(
  '/:customerId/loyalty/ledger',
  staffOrCustomerThenStaffPermission(Permission.LOYALTY_READ),
  validateParams(customerIdParamsSchema),
  validateQuery(listLedgerQuerySchema),
  customerController.listLoyaltyLedger
);

router.post(
  '/:customerId/loyalty/redeem',
  redeemPermissionMiddleware,
  validateParams(customerIdParamsSchema),
  validateBody(redeemPointsBodySchema),
  customerController.postRedeemPoints
);

router.post(
  '/:customerId/loyalty/earn',
  requirePermissions(Permission.LOYALTY_WRITE),
  validateParams(customerIdParamsSchema),
  validateBody(earnPointsBodySchema),
  customerController.postEarnPoints
);

router.post(
  '/:customerId/loyalty/adjust',
  requirePermissions(Permission.LOYALTY_WRITE),
  validateParams(customerIdParamsSchema),
  validateBody(adjustPointsBodySchema),
  customerController.postAdjustPoints
);

router.get(
  '/:customerId',
  staffOrCustomerThenStaffPermission(Permission.CUSTOMERS_READ),
  validateParams(customerIdParamsSchema),
  customerController.getCustomer
);

router.patch(
  '/:customerId',
  requirePermissions(Permission.CUSTOMERS_WRITE),
  validateParams(customerIdParamsSchema),
  validateBody(updateCustomerSchema),
  customerController.updateCustomer
);

router.delete(
  '/:customerId',
  requirePermissions(Permission.CUSTOMERS_WRITE),
  validateParams(customerIdParamsSchema),
  customerController.deleteCustomer
);

export const customerRouter = router;
