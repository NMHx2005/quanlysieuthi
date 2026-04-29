import type { Response } from 'express';

/**
 * Unified success envelope (PROJECT_SPEC): always sets `error: null`.
 */
export function sendSuccess<T>(
  res: Response,
  statusCode: number,
  data?: T,
  message?: string
): void {
  const body: {
    success: true;
    data?: T;
    message?: string;
    error: null;
  } = {
    success: true,
    error: null,
    ...(data !== undefined ? { data } : {}),
    ...(message !== undefined ? { message } : {}),
  };
  res.status(statusCode).json(body);
}
