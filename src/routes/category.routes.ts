import { Router } from 'express';

import * as categoryController from '../controllers/category.controller';
import { Permission } from '../config/permissions';
import { authenticate } from '../middlewares/authenticate';
import { requirePermissions } from '../middlewares/authorize';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/validateRequest';
import {
  categoryIdParamsSchema,
  createCategorySchema,
  listCategoryQuerySchema,
  updateCategorySchema,
} from '../validators/category.schema';

const router = Router();

router.use(authenticate);

router.get(
  '/tree',
  requirePermissions(Permission.CATALOG_READ),
  categoryController.getCategoryTree
);

router.get(
  '/',
  requirePermissions(Permission.CATALOG_READ),
  validateQuery(listCategoryQuerySchema),
  categoryController.listCategories
);
router.get(
  '/:categoryId',
  requirePermissions(Permission.CATALOG_READ),
  validateParams(categoryIdParamsSchema),
  categoryController.getCategory
);
router.post(
  '/',
  requirePermissions(Permission.CATALOG_WRITE),
  validateBody(createCategorySchema),
  categoryController.createCategory
);
router.patch(
  '/:categoryId',
  requirePermissions(Permission.CATALOG_WRITE),
  validateParams(categoryIdParamsSchema),
  validateBody(updateCategorySchema),
  categoryController.updateCategory
);
router.delete(
  '/:categoryId',
  requirePermissions(Permission.CATALOG_WRITE),
  validateParams(categoryIdParamsSchema),
  categoryController.deleteCategory
);

export const categoryRouter = router;
