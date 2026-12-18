import {
  createAgentRunRepository,
  createAuthSessionRepository,
  createConversationRepository,
  createDatabaseClient,
  createMessageRepository,
  createNoteChunkRepository,
  createNoteKeywordSearchRepository,
  createNoteRepository,
  createNoteVectorSearchRepository,
  createRefreshTokenRepository,
  createReminderRepository,
  createTaskRepository,
  createUserRepository,
  createAssistantRequestRepository,
  createToolExecutionRepository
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
export const noteVectorSearchRepository =
  createNoteVectorSearchRepository(prisma);
export const noteKeywordSearchRepository =
  createNoteKeywordSearchRepository(prisma);
export const conversationRepository = createConversationRepository(prisma);
export const messageRepository = createMessageRepository(prisma);
export const agentRunRepository = createAgentRunRepository(prisma);
export const assistantRequestRepository = createAssistantRequestRepository(prisma);
export const toolExecutionRepository =
  createToolExecutionRepository(prisma);