export { createDatabaseClient } from './prismaClient.js';

export { createUserRepository } from './repositories/user.repository.js';
export { createAuthSessionRepository } from './repositories/auth-session.repository.js';
export { createRefreshTokenRepository } from './repositories/refresh-token.repository.js';
export { createNoteRepository } from './repositories/note.repository.js';
export { createTaskRepository } from './repositories/task.repository.js';
export { createReminderRepository } from './repositories/reminder.repository.js';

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