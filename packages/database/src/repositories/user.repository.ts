import type {
  PrismaClient,
  User as PrismaUser,
  UserStatus,
} from '../generated/prisma/client.js';

export interface UserRecord {
  id: number;
  fullName: string;
  email: string;
  mobile: string | null;
  status: UserStatus;
  emailVerifiedAt: Date | null;
  mobileVerifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// Authentication-only projection. Do not return this from controllers.
export interface UserCredentialsRecord extends UserRecord {
  passwordHash: string;
}

export interface CreatePendingUserInput {
  fullName: string;
  email: string;
  mobile?: string;
  passwordHash: string;
}

export interface UserRepository {
  findById(id: number): Promise<UserRecord | null>;
  findByEmail(email: string): Promise<UserRecord | null>;
  findCredentialsByEmail(email: string): Promise<UserCredentialsRecord | null>;
  findByMobile(mobile: string): Promise<UserRecord | null>;
  createPendingUser(input: CreatePendingUserInput): Promise<UserRecord>;
}

class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: number): Promise<UserRecord | null> {
    const user = await this.prisma.user.findUnique({ where: { user_id: id } });
    return user ? toUserRecord(user) : null;
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    return user ? toUserRecord(user) : null;
  }

  async findCredentialsByEmail(email: string): Promise<UserCredentialsRecord | null> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    return user ? toUserCredentialsRecord(user) : null;
  }

  async findByMobile(mobile: string): Promise<UserRecord | null> {
    const user = await this.prisma.user.findUnique({
      where: { mobile },
    });

    return user ? toUserRecord(user) : null;
  }

  async createPendingUser(
    input: CreatePendingUserInput,
  ): Promise<UserRecord> {
    const user = await this.prisma.user.create({
      data: {
        fullName: input.fullName,
        email: input.email,
        mobile: input.mobile ?? null,
        passwordHash: input.passwordHash,
        status: 'PENDING_EMAIL_VERIFICATION',
      },
    });

    return toUserRecord(user);
  }
}

export function createUserRepository(prisma: PrismaClient): UserRepository {
  return new PrismaUserRepository(prisma);
}

/*
 * Keep the Prisma model inside this package. The API gets a safe record
 * without passwordHash or other database-only fields.
 */
function toUserRecord(user: PrismaUser): UserRecord {
  return {
    id: user.user_id,
    fullName: user.fullName,
    email: user.email,
    mobile: user.mobile,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt,
    mobileVerifiedAt: user.mobileVerifiedAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function toUserCredentialsRecord(user: PrismaUser): UserCredentialsRecord {
  return { ...toUserRecord(user), passwordHash: user.passwordHash };
}

