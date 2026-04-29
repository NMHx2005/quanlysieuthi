import { Router } from 'express';

import * as brandController from '../controllers/brand.controller';
import { Permission } from '../config/permissions';
import { authenticate } from '../middlewares/authenticate';
import { requirePermissions } from '../middlewares/authorize';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/validateRequest';
import {
  brandIdParamsSchema,
  createBrandSchema,
  listBrandQuerySchema,
  updateBrandSchema,
} from '../validators/brand.schema';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  requirePermissions(Permission.CATALOG_READ),
  validateQuery(listBrandQuerySchema),
  brandController.listBrands
);
router.get(
  '/:brandId',
  requirePermissions(Permission.CATALOG_READ),
  validateParams(brandIdParamsSchema),
  brandController.getBrand
);
router.post(
  '/',
  requirePermissions(Permission.CATALOG_WRITE),
  validateBody(createBrandSchema),
  brandController.createBrand
);
router.patch(
  '/:brandId',
  requirePermissions(Permission.CATALOG_WRITE),
  validateParams(brandIdParamsSchema),
  validateBody(updateBrandSchema),
  brandController.updateBrand
);
router.delete(
  '/:brandId',
  requirePermissions(Permission.CATALOG_WRITE),
  validateParams(brandIdParamsSchema),
  brandController.deleteBrand
);

export const brandRouter = router;
