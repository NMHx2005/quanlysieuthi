import type { Role, UserType } from '../constants/roles';

export type PublicUser = {
  id: string;
  email: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  userType: UserType;
  role: Role;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};
