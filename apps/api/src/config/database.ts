import {
  createDatabaseClient,
  createUserRepository,
} from '@marketplace/database';
import { env } from './env.js';

// The API process owns one Prisma client and shares it with repositories.
export const prisma = createDatabaseClient(env.DATABASE_URL);
export const userRepository = createUserRepository(prisma);
