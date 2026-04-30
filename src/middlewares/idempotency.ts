import type { NextFunction, Request, Response } from 'express';

/** Copies `Idempotency-Key` header onto `req.idempotencyKey` for downstream handlers. */
export function attachIdempotencyKey(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const raw = req.headers['idempotency-key'];
  req.idempotencyKey =
    typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : undefined;
  next();
}
