import {
  createAuthSessionRepository,
  createDatabaseClient,
  createNoteChunkRepository,
  createNoteRepository,
  createRefreshTokenRepository,
  createReminderRepository,
  createTaskRepository,
  createUserRepository,
} from '@marketplace/database';
import { env } from './env.js';

// The API process owns one Prisma client and shares it with repositories.
export const prisma = createDatabaseClient(env.DATABASE_URL);
export const userRepository = createUserRepository(prisma);
export const authSessionRepository = createAuthSessionRepository(prisma);
export const refreshTokenRepository = createRefreshTokenRepository(prisma);
export const noteRepository = createNoteRepository(prisma);
export const taskRepository = createTaskRepository(prisma);
export const reminderRepository = createReminderRepository(prisma);
export const noteChunkRepository = createNoteChunkRepository(prisma);
