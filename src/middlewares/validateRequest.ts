import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';

import { AppError } from './errorHandler';

function parseQueryAndAssign<T>(
  schema: ZodSchema<T>,
  value: unknown,
  req: Request,
  source: 'body' | 'query' | 'params'
): void {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new AppError(422, 'Validation failed', true, {
      source,
      fields: result.error.flatten(),
    });
  }
  if (source === 'body') {
    req.body = result.data;
  } else if (source === 'query') {
    req.query = result.data as Request['query'];
  } else {
    req.params = result.data as Request['params'];
  }
}

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      parseQueryAndAssign(schema, req.body, req, 'body');
      next();
    } catch (e) {
      next(e);
    }
  };
}

export function validateQuery<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      parseQueryAndAssign(schema, req.query, req, 'query');
      next();
    } catch (e) {
      next(e);
    }
  };
}

export function validateParams<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      parseQueryAndAssign(schema, req.params, req, 'params');
      next();
    } catch (e) {
      next(e);
    }
  };
}
