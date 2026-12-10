import type {
  AuthSession as PrismaAuthSession,
  PrismaClient,
  SessionRevokeReason,
  UserStatus,
} from '../generated/prisma/client.js';

export interface AuthSessionRecord {
  id: number;
  userId: number;
  sessionTokenHash: string;
  tokenFamilyId: string;
  createdAt: Date;
  lastSeenAt: Date;
  idleExpiresAt: Date;
  absoluteExpiresAt: Date;
  revokedAt: Date | null;
  revokeReason: SessionRevokeReason | null;
  ipHash: string | null;
  userAgent: string | null;
}

export interface ActiveAuthSession {
  id: number;
  userId: number;
  tokenFamilyId: string;
  lastSeenAt: Date;
  absoluteExpiresAt: Date;
  userStatus: UserStatus;
}

export interface CreateAuthSessionInput {
  userId: number;
  sessionTokenHash: string;
  tokenFamilyId?: string;
  idleExpiresAt: Date;
  absoluteExpiresAt: Date;
  ipHash?: string;
  userAgent?: string;
}

export interface CreateLoginSessionInput extends CreateAuthSessionInput {
  tokenFamilyId: string;
  refreshTokenHash: string;
  refreshTokenExpiresAt: Date;
}

export interface AuthSessionRepository {
  create(input: CreateAuthSessionInput): Promise<AuthSessionRecord>;
  createLoginSession(input: CreateLoginSessionInput): Promise<AuthSessionRecord>;
  findActiveByTokenHash(tokenHash: string, now: Date): Promise<AuthSessionRecord | null>;
  findActiveWithUserByTokenHash(
  tokenHash: string,
  now: Date,
): Promise<ActiveAuthSession | null>;
  touchIfActive(sessionId: number, now: Date, idleExpiresAt: Date, touchBefore: Date): Promise<boolean>;
  revokeById(sessionId: number, reason: SessionRevokeReason, now: Date): Promise<boolean>;
  revokeFamily(familyId: string, reason: SessionRevokeReason, now: Date): Promise<number>;
  revokeAllForUser(userId: number, reason: SessionRevokeReason, now: Date): Promise<number>;
}

class PrismaAuthSessionRepository implements AuthSessionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(input: CreateAuthSessionInput): Promise<AuthSessionRecord> {
    const session = await this.prisma.authSession.create({
      data: {
        userId: input.userId,
        sessionTokenHash: input.sessionTokenHash,
        ...(input.tokenFamilyId ? { tokenFamilyId: input.tokenFamilyId } : {}),
        idleExpiresAt: input.idleExpiresAt,
        absoluteExpiresAt: input.absoluteExpiresAt,
        ipHash: input.ipHash ?? null,
        userAgent: input.userAgent ?? null,
      },
    });

    return toAuthSessionRecord(session);
  }

  async createLoginSession(input: CreateLoginSessionInput): Promise<AuthSessionRecord> {
    const session = await this.prisma.authSession.create({
      data: {
        userId: input.userId,
        sessionTokenHash: input.sessionTokenHash,
        ...(input.tokenFamilyId ? { tokenFamilyId: input.tokenFamilyId } : {}),
        idleExpiresAt: input.idleExpiresAt,
        absoluteExpiresAt: input.absoluteExpiresAt,
        ipHash: input.ipHash ?? null,
        userAgent: input.userAgent ?? null,
        refreshTokens: {
          create: {
            familyId: input.tokenFamilyId,
            tokenHash: input.refreshTokenHash,
            expiresAt: input.refreshTokenExpiresAt,
          },
        },
      },
    });

    return toAuthSessionRecord(session);
  }

  async findActiveByTokenHash(tokenHash: string, now: Date): Promise<AuthSessionRecord | null> {
    const session = await this.prisma.authSession.findFirst({
      where: {
        sessionTokenHash: tokenHash,
        revokedAt: null,
        idleExpiresAt: { gt: now },
        absoluteExpiresAt: { gt: now },
      },
    });

    return session ? toAuthSessionRecord(session) : null;
  }

  async findActiveWithUserByTokenHash(
  tokenHash: string,
  now: Date,
): Promise<ActiveAuthSession | null> {
  const session = await this.prisma.authSession.findFirst({
    relationLoadStrategy:'join',
    where: {
      sessionTokenHash: tokenHash,
      revokedAt: null,
      idleExpiresAt: { gt: now },
      absoluteExpiresAt: { gt: now },
    },

    select: {
      auth_session_id: true,
      userId: true,
      tokenFamilyId: true,
      lastSeenAt: true,
      absoluteExpiresAt: true,

      user: {
        select: {
          status: true,
        },
      },
    },
  });

  if (!session) return null;

  return {
    id: session.auth_session_id,
    userId: session.userId,
    tokenFamilyId: session.tokenFamilyId,
    lastSeenAt: session.lastSeenAt,
    absoluteExpiresAt: session.absoluteExpiresAt,
    userStatus: session.user.status,
  };
}

  async touchIfActive(
  sessionId: number,
  now: Date,
  idleExpiresAt: Date,
  touchBefore: Date,
): Promise<boolean> {
  const result = await this.prisma.authSession.updateMany({
    where: {
      auth_session_id: sessionId,
      revokedAt: null,
      idleExpiresAt: { gt: now },
      absoluteExpiresAt: { gt: now },
      lastSeenAt: { lt: touchBefore },
    },

    data: {
      lastSeenAt: now,
      idleExpiresAt,
    },
  });

  return result.count === 1;
}

  async revokeById(sessionId: number, reason: SessionRevokeReason, now: Date): Promise<boolean> {
    const result = await this.prisma.authSession.updateMany({
      where: { auth_session_id: sessionId, revokedAt: null },
      data: { revokedAt: now, revokeReason: reason },
    });

    return result.count === 1;
  }

  async revokeFamily(familyId: string, reason: SessionRevokeReason, now: Date): Promise<number> {
    const result = await this.prisma.authSession.updateMany({
      where: { tokenFamilyId: familyId, revokedAt: null },
      data: { revokedAt: now, revokeReason: reason },
    });

    return result.count;
  }

  async revokeAllForUser(userId: number, reason: SessionRevokeReason, now: Date): Promise<number> {
    const result = await this.prisma.authSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now, revokeReason: reason },
    });

    return result.count;
  }
}

export function createAuthSessionRepository(prisma: PrismaClient): AuthSessionRepository {
  return new PrismaAuthSessionRepository(prisma);
}

function toAuthSessionRecord(session: PrismaAuthSession): AuthSessionRecord {
  return {
    id: session.auth_session_id,
    userId: session.userId,
    sessionTokenHash: session.sessionTokenHash,
    tokenFamilyId: session.tokenFamilyId,
    createdAt: session.createdAt,
    lastSeenAt: session.lastSeenAt,
    idleExpiresAt: session.idleExpiresAt,
    absoluteExpiresAt: session.absoluteExpiresAt,
    revokedAt: session.revokedAt,
    revokeReason: session.revokeReason,
    ipHash: session.ipHash,
    userAgent: session.userAgent,
  };
}
