import mongoose from 'mongoose';
import { z } from 'zod';

export const mongoIdSchema = z.string().refine((id) => mongoose.Types.ObjectId.isValid(id), {
  message: 'Invalid ObjectId',
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
