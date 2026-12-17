import type { PrismaClient } from "../generated/prisma/client.js";

export interface CreateConversationInput {
  userId: number;
  title?: string;
}

export interface ConversationRecord {
  conversationId: number;
  userId: number;
  threadId: string;
  title: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConversationRepository {
  create(
    input: CreateConversationInput,
  ): Promise<ConversationRecord>;

  findById(
    conversationId: number,
    userId: number,
  ): Promise<ConversationRecord | null>;

  findManyByUser(
    userId: number,
    limit: number,
    offset: number,
  ): Promise<ConversationRecord[]>;

  updateTitle(
    conversationId: number,
    userId: number,
    title: string,
  ): Promise<ConversationRecord | null>;

  delete(
    conversationId: number,
    userId: number,
  ): Promise<boolean>;
}

class PrismaConversationRepository
  implements ConversationRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  async create(
    input: CreateConversationInput,
  ): Promise<ConversationRecord> {
    return this.prisma.conversation.create({
      data: {
        userId: input.userId,
        title: input.title,
      },
    });
  }

  async findById(
    conversationId: number,
    userId: number,
  ): Promise<ConversationRecord | null> {
    return this.prisma.conversation.findFirst({
      where: {
        conversationId,
        userId,
      },
    });
  }

  async findManyByUser(
    userId: number,
    limit: number,
    offset: number,
  ): Promise<ConversationRecord[]> {
    return this.prisma.conversation.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      take: limit,
      skip: offset,
    });
  }

  async updateTitle(
    conversationId: number,
    userId: number,
    title: string,
  ): Promise<ConversationRecord | null> {
    const result = await this.prisma.conversation.updateMany({
      where: {
        conversationId,
        userId,
      },
      data: { title },
    });

    if (result.count === 0) {
      return null;
    }

    return this.findById(conversationId, userId);
  }

  async delete(
    conversationId: number,
    userId: number,
  ): Promise<boolean> {
    const result = await this.prisma.conversation.deleteMany({
      where: {
        conversationId,
        userId,
      },
    });

    return result.count > 0;
  }
}

export function createConversationRepository(
  prisma: PrismaClient,
): ConversationRepository {
  return new PrismaConversationRepository(prisma);
}