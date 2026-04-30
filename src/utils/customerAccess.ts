import type { Request } from 'express';

import { AppError } from '../middlewares/errorHandler';
import * as customerRepo from '../repositories/customer.repository';

/** Staff may access any customer; app Customer role may only access their linked profile. */
export async function assertOwnCustomerOrStaff(
  req: Request,
  customerId: string
): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Authentication required');
  }
  if (req.user.role === 'Customer') {
    const c = await customerRepo.findCustomerByUserId(req.user.id);
    if (!c || String(c._id) !== customerId) {
      throw new AppError(403, 'You can only access your own customer record');
    }
  }
}
