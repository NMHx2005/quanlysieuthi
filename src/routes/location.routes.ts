import { Router } from 'express';

import * as locationController from '../controllers/location.controller';
import { Permission } from '../config/permissions';
import { authenticate } from '../middlewares/authenticate';
import { requirePermissions } from '../middlewares/authorize';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/validateRequest';
import {
  createLocationSchema,
  listLocationQuerySchema,
  locationIdParamsSchema,
  updateLocationSchema,
} from '../validators/location.schema';

const router = Router();

router.use(authenticate);

/**
 * @openapi
 * /locations:
 *   get:
 *     summary: List locations
 *     tags: [Locations]
 *     security: [{ bearerAuth: [] }]
 */
router.get(
  '/',
  requirePermissions(Permission.INVENTORY_READ),
  validateQuery(listLocationQuerySchema),
  locationController.listLocations
);
router.get(
  '/:locationId',
  requirePermissions(Permission.INVENTORY_READ),
  validateParams(locationIdParamsSchema),
  locationController.getLocation
);
router.post(
  '/',
  requirePermissions(Permission.INVENTORY_WRITE),
  validateBody(createLocationSchema),
  locationController.createLocation
);
router.patch(
  '/:locationId',
  requirePermissions(Permission.INVENTORY_WRITE),
  validateParams(locationIdParamsSchema),
  validateBody(updateLocationSchema),
  locationController.updateLocation
);
router.delete(
  '/:locationId',
  requirePermissions(Permission.INVENTORY_WRITE),
  validateParams(locationIdParamsSchema),
  locationController.deleteLocation
);

export const locationRouter = router;
