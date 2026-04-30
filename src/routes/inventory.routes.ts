import { Router } from 'express';

import * as inventoryController from '../controllers/inventory.controller';
import { Permission } from '../config/permissions';
import { authenticate } from '../middlewares/authenticate';
import { requirePermissions } from '../middlewares/authorize';
import { validateBody, validateQuery } from '../middlewares/validateRequest';
import {
  applyMovementBodySchema,
  listInventoryMovementsQuerySchema,
  listInventoryStockQuerySchema,
  listLowStockQuerySchema,
} from '../validators/inventory.schema';

const router = Router();

router.use(authenticate);

/**
 * @openapi
 * /inventory/stock:
 *   get:
 *     summary: List stock rows
 *     tags: [Inventory]
 *     security: [{ bearerAuth: [] }]
 */
router.get(
  '/stock',
  requirePermissions(Permission.INVENTORY_READ),
  validateQuery(listInventoryStockQuerySchema),
  inventoryController.listStock
);
router.get(
  '/movements',
  requirePermissions(Permission.INVENTORY_READ),
  validateQuery(listInventoryMovementsQuerySchema),
  inventoryController.listMovements
);
router.post(
  '/movements',
  requirePermissions(Permission.INVENTORY_WRITE),
  validateBody(applyMovementBodySchema),
  inventoryController.postMovement
);
router.get(
  '/low-stock',
  requirePermissions(Permission.INVENTORY_READ),
  validateQuery(listLowStockQuerySchema),
  inventoryController.listLowStock
);

export const inventoryRouter = router;
