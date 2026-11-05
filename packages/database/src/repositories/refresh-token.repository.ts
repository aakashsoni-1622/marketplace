import type {
  PrismaClient,
  RefreshToken as PrismaRefreshToken,
} from '../generated/prisma/client.js';

export interface RefreshTokenRecord {
  id: number;
  sessionId: number;
  familyId: string;
  tokenHash: string;
  issuedAt: Date;
  expiresAt: Date;
  usedAt: Date | null;
  revokedAt: Date | null;
  reuseDetectedAt: Date | null;
  replacedById: number | null;
}

export interface CreateRefreshTokenInput {
  sessionId: number;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
}

export type RotateRefreshTokenResult =
  | { status: 'ROTATED'; previous: RefreshTokenRecord; replacement: RefreshTokenRecord }
  | { status: 'REUSE_DETECTED'; token: RefreshTokenRecord }
  | { status: 'INVALID' };

export interface RefreshTokenRepository {
  create(input: CreateRefreshTokenInput): Promise<RefreshTokenRecord>;
  findByTokenHash(tokenHash: string): Promise<RefreshTokenRecord | null>;
  rotate(
    presentedTokenHash: string,
    replacementTokenHash: string,
    replacementExpiresAt: Date,
    now: Date,
  ): Promise<RotateRefreshTokenResult>;
  revokeFamily(familyId: string, now: Date): Promise<number>;
}

class PrismaRefreshTokenRepository implements RefreshTokenRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(input: CreateRefreshTokenInput): Promise<RefreshTokenRecord> {
    const token = await this.prisma.refreshToken.create({ data: input });
    return toRefreshTokenRecord(token);
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    const token = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });
    return token ? toRefreshTokenRecord(token) : null;
  }

  async rotate(
    presentedTokenHash: string,
    replacementTokenHash: string,
    replacementExpiresAt: Date,
    now: Date,
  ): Promise<RotateRefreshTokenResult> {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.refreshToken.findUnique({ where: { tokenHash: presentedTokenHash } });
      if (!current) return { status: 'INVALID' };

      // A second use of an already consumed token indicates credential theft.
      if (current.usedAt) {
        await this.revokeFamilyInTransaction(tx, current.familyId, now, true);
        return { status: 'REUSE_DETECTED', token: toRefreshTokenRecord(current) };
      }

      if (current.revokedAt || current.expiresAt <= now) return { status: 'INVALID' };

      // The conditional update makes only one concurrent request eligible to rotate.
      const consumed = await tx.refreshToken.updateMany({
        where: {
          refresh_token_id: current.refresh_token_id,
          usedAt: null,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });

      if (consumed.count !== 1) {
        await this.revokeFamilyInTransaction(tx, current.familyId, now, true);
        return { status: 'REUSE_DETECTED', token: toRefreshTokenRecord(current) };
      }

      const replacement = await tx.refreshToken.create({
        data: {
          sessionId: current.sessionId,
          familyId: current.familyId,
          tokenHash: replacementTokenHash,
          expiresAt: replacementExpiresAt,
        },
      });

      const previous = await tx.refreshToken.update({
        where: { refresh_token_id: current.refresh_token_id },
        data: { replacedById: replacement.refresh_token_id },
      });

      return {
        status: 'ROTATED',
        previous: toRefreshTokenRecord(previous),
        replacement: toRefreshTokenRecord(replacement),
      };
    });
  }

  async revokeFamily(familyId: string, now: Date): Promise<number> {
    const result = await this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: now },
    });
    return result.count;
  }

  private async revokeFamilyInTransaction(
    tx: Parameters<PrismaClient['$transaction']>[0] extends (tx: infer T) => unknown ? T : never,
    familyId: string,
    now: Date,
    markReuse: boolean,
  ): Promise<void> {
    await tx.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: {
        revokedAt: now,
        ...(markReuse ? { reuseDetectedAt: now } : {}),
      },
    });
    await tx.authSession.updateMany({
      where: { tokenFamilyId: familyId, revokedAt: null },
      data: { revokedAt: now, revokeReason: 'TOKEN_REUSE_DETECTED' },
    });
  }
}

export function createRefreshTokenRepository(prisma: PrismaClient): RefreshTokenRepository {
  return new PrismaRefreshTokenRepository(prisma);
}

function toRefreshTokenRecord(token: PrismaRefreshToken): RefreshTokenRecord {
  return {
    id: token.refresh_token_id,
    sessionId: token.sessionId,
    familyId: token.familyId,
    tokenHash: token.tokenHash,
    issuedAt: token.issuedAt,
    expiresAt: token.expiresAt,
    usedAt: token.usedAt,
    revokedAt: token.revokedAt,
    reuseDetectedAt: token.reuseDetectedAt,
    replacedById: token.replacedById,
  };
}
