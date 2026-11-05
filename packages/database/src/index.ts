export { createDatabaseClient } from './prismaClient.js';

export { createUserRepository } from './repositories/user.repository.js';
export { createAuthSessionRepository } from './repositories/auth-session.repository.js';
export { createRefreshTokenRepository } from './repositories/refresh-token.repository.js';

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
  RotateRefreshTokenResult,
} from './repositories/refresh-token.repository.js';
