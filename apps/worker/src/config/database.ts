import {
  createDatabaseClient,
  createNoteRagIndexRepository,
  createOutboxRepository,
} from '@marketplace/database';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL must be configured for the worker.');
}

export const prisma = createDatabaseClient(databaseUrl);

export const outboxRepository = createOutboxRepository(prisma);
export const noteRagIndexRepository = createNoteRagIndexRepository(prisma);
