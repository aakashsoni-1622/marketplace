import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { authSessionRepository, refreshTokenRepository, userRepository } from '../../config/database.js';
import { env } from '../../config/env.js';
import { Errors } from '../../shared/errors.js';
import type { LoginRequest, RegisterRequest } from './auth.schemas.js';
import { generateOpaqueToken, hashAuthToken } from './auth.tokens.js';

export interface LoginContext {
  ipHash?: string;
  userAgent?: string;
}

export interface LoginResult {
  user: {
    id: number;
    fullName: string;
    email: string;
  };
  sessionToken: string;
  refreshToken: string;
  sessionExpiresAt: Date;
  refreshTokenExpiresAt: Date;
}

export interface RefreshResult {
  sessionToken: string;
  refreshToken: string;
  sessionExpiresAt: Date;
  refreshTokenExpiresAt: Date;
}

export async function loginUser(input: LoginRequest, context: LoginContext = {}): Promise<LoginResult> {
  const user = await userRepository.findCredentialsByEmail(input.email);

  // Keep the public error identical for an absent email, bad password, and inactive account.
  if (!user || user.status !== 'ACTIVE' || !(await argon2.verify(user.passwordHash, input.password))) {
    throw Errors.unauthorized('Invalid email or password');
  }

  const now = new Date();
  const sessionExpiresAt = new Date(now.getTime() + env.SESSION_ABSOLUTE_TTL_MS);
  const refreshTokenExpiresAt = new Date(now.getTime() + env.REFRESH_TOKEN_TTL_MS);
  const idleExpiresAt = new Date(
    Math.min(now.getTime() + env.SESSION_IDLE_TTL_MS, sessionExpiresAt.getTime()),
  );
  const tokenFamilyId = randomUUID();
  const sessionToken = generateOpaqueToken();
  const refreshToken = generateOpaqueToken();

  // Nested creation makes the session and initial refresh token one database transaction.
  await authSessionRepository.createLoginSession({
    userId: user.id,
    sessionTokenHash: hashAuthToken('session', sessionToken),
    tokenFamilyId,
    idleExpiresAt,
    absoluteExpiresAt: sessionExpiresAt,
    refreshTokenHash: hashAuthToken('refresh', refreshToken),
    refreshTokenExpiresAt,
    ipHash: context.ipHash,
    userAgent: context.userAgent,
  });

  return {
    user: { id: user.id, fullName: user.fullName, email: user.email },
    sessionToken,
    refreshToken,
    sessionExpiresAt,
    refreshTokenExpiresAt,
  };
}

export async function refreshSession(rawRefreshToken: string): Promise<RefreshResult> {
  const now = new Date();
  const sessionToken = generateOpaqueToken();
  const refreshToken = generateOpaqueToken();
  const sessionExpiresAt = new Date(now.getTime() + env.SESSION_ABSOLUTE_TTL_MS);
  const refreshTokenExpiresAt = new Date(now.getTime() + env.REFRESH_TOKEN_TTL_MS);
  const idleExpiresAt = new Date(
    Math.min(now.getTime() + env.SESSION_IDLE_TTL_MS, sessionExpiresAt.getTime()),
  );

  const result = await refreshTokenRepository.rotate({
    presentedTokenHash: hashAuthToken('refresh', rawRefreshToken),
    replacementTokenHash: hashAuthToken('refresh', refreshToken),
    replacementExpiresAt: refreshTokenExpiresAt,
    newSessionTokenHash: hashAuthToken('session', sessionToken),
    newSessionIdleExpiresAt: idleExpiresAt,
    newSessionAbsoluteExpiresAt: sessionExpiresAt,
    now,
  });

  if (result.status !== 'ROTATED') throw Errors.unauthorized();

  return { sessionToken, refreshToken, sessionExpiresAt, refreshTokenExpiresAt };
}

export async function registerUser(input: RegisterRequest) {
  const existingEmail = await userRepository.findByEmail(input.email);
  if (existingEmail) {
    throw Errors.conflict('An account with this email already exists');
  }

  if (input.mobile) {
    const existingMobile = await userRepository.findByMobile(input.mobile);
    if (existingMobile) {
      throw Errors.conflict('An account with this mobile number already exists');
    }
  }

  const passwordHash = await argon2.hash(input.password, {
    type: argon2.argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });

  try {
    return await userRepository.createPendingUser({
      fullName: input.fullName,
      email: input.email,
      mobile: input.mobile,
      passwordHash,
    });
  } catch (error) {
    // The pre-check improves the response, but this handles concurrent requests.
    if (isUniqueConstraintError(error)) {
      throw Errors.conflict('An account with this email or mobile number already exists');
    }
    throw error;
  }
}

function isUniqueConstraintError(error: unknown): error is { code: 'P2002' } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

