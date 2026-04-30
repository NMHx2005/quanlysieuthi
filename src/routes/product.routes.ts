import { Router } from 'express';

import * as productController from '../controllers/product.controller';
import { Permission } from '../config/permissions';
import { authenticate } from '../middlewares/authenticate';
import { requirePermissions } from '../middlewares/authorize';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/validateRequest';
import {
  createProductSchema,
  listProductQuerySchema,
  productIdParamsSchema,
  updateProductSchema,
} from '../validators/product.schema';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  requirePermissions(Permission.CATALOG_READ),
  validateQuery(listProductQuerySchema),
  productController.listProducts
);
router.get(
  '/:productId',
  requirePermissions(Permission.CATALOG_READ),
  validateParams(productIdParamsSchema),
  productController.getProduct
);
router.post(
  '/',
  requirePermissions(Permission.CATALOG_WRITE),
  validateBody(createProductSchema),
  productController.createProduct
);
router.patch(
  '/:productId',
  requirePermissions(Permission.CATALOG_WRITE),
  validateParams(productIdParamsSchema),
  validateBody(updateProductSchema),
  productController.updateProduct
);
router.delete(
  '/:productId',
  requirePermissions(Permission.CATALOG_WRITE),
  validateParams(productIdParamsSchema),
  productController.deleteProduct
);

export const productRouter = router;
