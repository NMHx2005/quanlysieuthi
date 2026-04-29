import type { Role, UserType } from '../constants/roles';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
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
