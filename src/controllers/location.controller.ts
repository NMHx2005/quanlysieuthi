import type { Request, Response } from 'express';

import * as locationService from '../services/location.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';

export const createLocation = asyncHandler(async (req: Request, res: Response) => {
  const location = await locationService.createLocation(req.body);
  sendSuccess(res, 201, { location }, 'Location created');
});

export const getLocation = asyncHandler(async (req: Request, res: Response) => {
  const location = await locationService.getLocationById(
    req.params.locationId as string
  );
  sendSuccess(res, 200, { location });
});

export const updateLocation = asyncHandler(async (req: Request, res: Response) => {
  const location = await locationService.updateLocation(
    req.params.locationId as string,
    req.body
  );
  sendSuccess(res, 200, { location }, 'Location updated');
});

export const deleteLocation = asyncHandler(async (req: Request, res: Response) => {
  await locationService.deleteLocation(req.params.locationId as string);
  sendSuccess(res, 200, undefined, 'Location deleted');
});

export const listLocations = asyncHandler(async (req: Request, res: Response) => {
  const q = req.query as Record<string, unknown>;
  const result = await locationService.listLocations({
    page: q.page as number,
    limit: q.limit as number,
    q: q.q as string | undefined,
    isActive: q.isActive === undefined ? undefined : Boolean(q.isActive),
  });
  sendSuccess(res, 200, result);
});
