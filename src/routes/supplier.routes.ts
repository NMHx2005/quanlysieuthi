import { Router } from 'express';

import * as supplierController from '../controllers/supplier.controller';
import { Permission } from '../config/permissions';
import { authenticate } from '../middlewares/authenticate';
import { requirePermissions } from '../middlewares/authorize';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/validateRequest';
import {
  createSupplierSchema,
  listSupplierQuerySchema,
  supplierIdParamsSchema,
  updateSupplierSchema,
} from '../validators/supplier.schema';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  requirePermissions(Permission.CATALOG_READ),
  validateQuery(listSupplierQuerySchema),
  supplierController.listSuppliers
);
router.get(
  '/:supplierId',
  requirePermissions(Permission.CATALOG_READ),
  validateParams(supplierIdParamsSchema),
  supplierController.getSupplier
);
router.post(
  '/',
  requirePermissions(Permission.CATALOG_WRITE),
  validateBody(createSupplierSchema),
  supplierController.createSupplier
);
router.patch(
  '/:supplierId',
  requirePermissions(Permission.CATALOG_WRITE),
  validateParams(supplierIdParamsSchema),
  validateBody(updateSupplierSchema),
  supplierController.updateSupplier
);
router.delete(
  '/:supplierId',
  requirePermissions(Permission.CATALOG_WRITE),
  validateParams(supplierIdParamsSchema),
  supplierController.deleteSupplier
);

export const supplierRouter = router;
