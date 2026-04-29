import bcrypt from 'bcryptjs';

import { env } from '../config/env';

export function hashSecret(value: string): string {
  return bcrypt.hashSync(value, env.BCRYPT_ROUNDS);
}

export function compareSecret(plain: string, hashed: string): boolean {
  return bcrypt.compareSync(plain, hashed);
}
