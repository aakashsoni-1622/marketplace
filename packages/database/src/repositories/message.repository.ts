import type { Prisma, PrismaClient } from "../generated/prisma/client.js";
import { MessageRole } from "../generated/prisma/enums.js";


export interface CreateMessageInput {
  conversationId: number;
  userId: number;
  role: MessageRole;
  content: string;
  metadata?: Prisma.InputJsonValue;
}

export interface MessageRecord {
  messageId: number;
  conversationId: number;
  role: MessageRole;
  content: string;
  metadata: Prisma.JsonValue | null;
  createdAt: Date;
}

export interface MessageRepository {
  create(input: CreateMessageInput): Promise<MessageRecord>;

  findById(
    messageId: number,
    userId: number,
  ): Promise<MessageRecord | null>;

  findManyByConversation(
    conversationId: number,
    userId: number,
    limit: number,
    offset: number,
  ): Promise<MessageRecord[]>;

  countByConversation(
    conversationId: number,
    userId: number,
  ): Promise<number>;
}
    
class PrismaMessageRepository implements MessageRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(input: CreateMessageInput): Promise<MessageRecord> {
    return this.prisma.message.create({
      data: {
        role: input.role,
        content: input.content,
        metadata: input.metadata,

        conversation: {
          connect: {
            conversationId_userId: {
              conversationId: input.conversationId,
              userId: input.userId,
            },
          },
        },
      },
    });
  }

  async findById(
    messageId: number,
    userId: number,
  ): Promise<MessageRecord | null> {
    return this.prisma.message.findFirst({
      where: {
        messageId,
        conversation: {
          is: { userId },
        },
      },
    });
  }

  async findManyByConversation(
    conversationId: number,
    userId: number,
    limit: number,
    offset: number,
  ): Promise<MessageRecord[]> {
    return this.prisma.message.findMany({
      where: {
        conversationId,
        conversation: {
          is: { userId },
        },
      },
      orderBy: [
        { createdAt: "asc" },
        { messageId: "asc" },
      ],
      take: limit,
      skip: offset,
    });
  }

  async countByConversation(
    conversationId: number,
    userId: number,
  ): Promise<number> {
    return this.prisma.message.count({
      where: {
        conversationId,
        conversation: {
          is: { userId },
        },
      },
    });
  }
}

export function createMessageRepository(
  prisma: PrismaClient,
): MessageRepository {
  return new PrismaMessageRepository(prisma);
}