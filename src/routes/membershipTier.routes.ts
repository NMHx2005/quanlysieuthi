import { Router } from 'express';

import * as membershipTierController from '../controllers/membershipTier.controller';
import { Permission } from '../config/permissions';
import { authenticate } from '../middlewares/authenticate';
import { requirePermissions } from '../middlewares/authorize';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/validateRequest';
import {
  createMembershipTierSchema,
  listMembershipTierQuerySchema,
  tierIdParamsSchema,
  updateMembershipTierSchema,
} from '../validators/membershipTier.schema';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  requirePermissions(Permission.LOYALTY_READ),
  validateQuery(listMembershipTierQuerySchema),
  membershipTierController.listTiers
);

router.post(
  '/',
  requirePermissions(Permission.LOYALTY_WRITE),
  validateBody(createMembershipTierSchema),
  membershipTierController.createTier
);

router.patch(
  '/:tierId',
  requirePermissions(Permission.LOYALTY_WRITE),
  validateParams(tierIdParamsSchema),
  validateBody(updateMembershipTierSchema),
  membershipTierController.updateTier
);

export const membershipTierRouter = router;
