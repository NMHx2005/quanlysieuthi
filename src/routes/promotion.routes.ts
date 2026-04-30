import { Router } from 'express';

import * as promotionController from '../controllers/promotion.controller';
import { Permission } from '../config/permissions';
import { authenticate } from '../middlewares/authenticate';
import { requirePermissions } from '../middlewares/authorize';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/validateRequest';
import {
  createPromotionSchema,
  listPromotionQuerySchema,
  promotionIdParamsSchema,
  updatePromotionSchema,
} from '../validators/promotion.schema';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  requirePermissions(Permission.PROMOTIONS_READ),
  validateQuery(listPromotionQuerySchema),
  promotionController.listPromotions
);
router.get(
  '/:promotionId',
  requirePermissions(Permission.PROMOTIONS_READ),
  validateParams(promotionIdParamsSchema),
  promotionController.getPromotion
);
router.post(
  '/',
  requirePermissions(Permission.PROMOTIONS_WRITE),
  validateBody(createPromotionSchema),
  promotionController.createPromotion
);
router.patch(
  '/:promotionId',
  requirePermissions(Permission.PROMOTIONS_WRITE),
  validateParams(promotionIdParamsSchema),
  validateBody(updatePromotionSchema),
  promotionController.updatePromotion
);
router.delete(
  '/:promotionId',
  requirePermissions(Permission.PROMOTIONS_WRITE),
  validateParams(promotionIdParamsSchema),
  promotionController.deletePromotion
);

export const promotionRouter = router;
