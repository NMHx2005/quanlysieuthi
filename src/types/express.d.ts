import type { Role, UserType } from '../constants/roles';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      /** From `Idempotency-Key` header when `attachIdempotencyKey` middleware is used. */
      idempotencyKey?: string;
      user?: {
        id: string;
        email: string;
        role: Role;
        userType: UserType;
        permissions: string[];
      };
    }
  }
}

export {};
