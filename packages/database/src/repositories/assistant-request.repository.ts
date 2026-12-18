import { AssistantRequestStatus, PrismaClient } from "../generated/prisma/client.js";


export interface AssistantRequestInput {
  userId: number;
  idempotencyKey: string;
  requestHash: string;
}

export function createAssistantRequestRepository(prisma: PrismaClient) {
  return {
    async claim(input: AssistantRequestInput) {
      return prisma.assistantRequest.create({
        data: {
          ...input,
          status: AssistantRequestStatus.PROCESSING,
        },
      });
    },

    async findByKey(userId: number, idempotencyKey: string) {
      return prisma.assistantRequest.findUnique({
        where: {
          userId_idempotencyKey: {
            userId,
            idempotencyKey,
          },
        },
      });
    },

    async complete(
      userId: number,
      idempotencyKey: string,
      response: object,
    ) {
      return prisma.assistantRequest.updateMany({
        where: {
          userId,
          idempotencyKey,
          status: AssistantRequestStatus.PROCESSING,
        },
        data: {
          status: AssistantRequestStatus.COMPLETED,
          response,
        },
      });
    },

    async fail(userId: number, idempotencyKey: string) {
      return prisma.assistantRequest.updateMany({
        where: {
          userId,
          idempotencyKey,
          status: AssistantRequestStatus.PROCESSING,
        },
        data: {
          status: AssistantRequestStatus.FAILED,
        },
      });
    },
  };
}
