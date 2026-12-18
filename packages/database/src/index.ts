export { createDatabaseClient } from './prismaClient.js';

export { createUserRepository } from './repositories/user.repository.js';
export { createAuthSessionRepository } from './repositories/auth-session.repository.js';
export { createRefreshTokenRepository } from './repositories/refresh-token.repository.js';
export { createNoteRepository } from './repositories/note.repository.js';
export { createTaskRepository } from './repositories/task.repository.js';
export { createReminderRepository } from './repositories/reminder.repository.js';
export { createNoteChunkRepository } from './repositories/note-chunk.repository.js';
export { createNoteRagIndexRepository } from './repositories/note-rag-index.repository.js';
export { createNoteVectorSearchRepository } from './repositories/note-vector-search.repository.js';
export { createNoteKeywordSearchRepository } from './repositories/note-keyword-search.repository.js';
export { createOutboxRepository } from './repositories/outbox.repository.js';
export { createConversationRepository } from './repositories/conversation.repository.js';
export { createMessageRepository } from './repositories/message.repository.js';
export { createAssistantRequestRepository } from './repositories/assistant-request.repository.js';
export { createAgentRunRepository } from './repositories/agent-run.repository.js';
export { createToolExecutionRepository } from './repositories/tool-execution.repository.js';

export type {
  CreatePendingUserInput,
  UserRecord,
  UserRepository,
} from './repositories/user.repository.js';

export type {
  AuthSessionRecord,
  AuthSessionRepository,
  CreateAuthSessionInput,
  CreateLoginSessionInput,
} from './repositories/auth-session.repository.js';

export type {
  CreateRefreshTokenInput,
  RefreshTokenRecord,
  RefreshTokenRepository,
  RotateRefreshTokenInput,
  RotateRefreshTokenResult,
} from './repositories/refresh-token.repository.js';

export type {
  NoteRecord,
  CreateNoteInput,
  UpdateNoteInput,
  ListNotesInput,
  NoteListResult,
  NoteRepository,
} from './repositories/note.repository.js';

export type {
  TaskRecord,
  CreateTaskInput,
  UpdateTaskInput,
  ListTasksInput,
  TaskListResult,
  TaskRepository,
} from './repositories/task.repository.js';

export type {
  ReminderRecord,
  CreateReminderInput,
  UpdateReminderInput,
  ListRemindersInput,
  ReminderListResult,
  ReminderRepository,
} from './repositories/reminder.repository.js';

export { ReminderMode, ReminderStatus } from './generated/prisma/client.js';

export type {
  NoteChunkRecord,
  NoteChunkInput,
  ReplaceNoteChunksInput,
  NoteChunkRepository,
} from './repositories/note-chunk.repository.js';

export type {
  IndexableNote,
  CommitIndexingInput,
} from '@marketplace/ai';

export type {
  RetrievedChunk,
  VectorSearchOptions,
  VectorSearchRepository,
  RetrievalOptions,
  RetrievalResult,
} from '@marketplace/ai';

export type {
  RetrievedKeywordChunk,
  KeywordSearchOptions,
  KeywordSearchRepository,
} from './repositories/note-keyword-search.repository.js';

export type {
  OutboxEventRecord,
  OutboxRepository,
} from './repositories/outbox.repository.js';

export type {
  CreateConversationInput,
  ConversationRecord,
  ConversationRepository,
} from './repositories/conversation.repository.js';

export type {
  CreateMessageInput,
  MessageRecord,
  MessageRepository,
} from './repositories/message.repository.js';

export { MessageRole } from './generated/prisma/client.js';

export type {
  CreateAgentRunInput,
  AgentRunRecord,
  AgentRunRepository,
} from './repositories/agent-run.repository.js';

export { AgentRunStatus } from './generated/prisma/enums.js';

export type {
  AssistantRequestInput,
} from './repositories/assistant-request.repository.js';

export type {
  CreateToolExecutionInput,
  ToolExecutionRepository,
} from './repositories/tool-execution.repository.js';

export { ToolExecutionStatus } from './generated/prisma/enums.js';