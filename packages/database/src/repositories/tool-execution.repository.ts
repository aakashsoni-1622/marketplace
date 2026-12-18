
import type {
  Prisma,
  PrismaClient,
} from '../generated/prisma/client.js';
import {
  ToolExecutionStatus,
} from '../generated/prisma/enums.js';

export interface CreateToolExecutionInput {
  agentRunId: number;
  toolName: string;
  input: Prisma.InputJsonValue;
  inputSummary?: string | null;
}

export interface ToolExecutionRepository {
  createPending(
    input: CreateToolExecutionInput,
    userId: number,
  ): Promise<{
    toolExecutionId: number;
    agentRunId: number;
    toolName: string;
    input: Prisma.JsonValue;
    inputSummary: string | null;
    status: ToolExecutionStatus;
    createdAt: Date;
  } | null>;

  findById(
    toolExecutionId: number,
    userId: number,
  ): Promise<{
    toolExecutionId: number;
    agentRunId: number;
    toolName: string;
    input: Prisma.JsonValue;
    inputSummary: string | null;
    status: ToolExecutionStatus;
    resultRef: string | null;
    errorMessage: string | null;
    createdAt: Date;
    updatedAt: Date;
    completedAt: Date | null;
  } | null>;

  listByAgentRun(
    agentRunId: number,
    userId: number,
  ): Promise<{
    toolExecutionId: number;
    agentRunId: number;
    toolName: string;
    input: Prisma.JsonValue;
    inputSummary: string | null;
    status: ToolExecutionStatus;
    resultRef: string | null;
    errorMessage: string | null;
    createdAt: Date;
    updatedAt: Date;
    completedAt: Date | null;
  }[]>;

  markRunning(
    toolExecutionId: number,
    userId: number,
  ): Promise<boolean>;

  markSucceeded(
    toolExecutionId: number,
    userId: number,
    resultRef?: string | null,
  ): Promise<boolean>;

  markFailed(
    toolExecutionId: number,
    userId: number,
    errorMessage: string,
  ): Promise<boolean>;

  markRejected(
    toolExecutionId: number,
    userId: number,
  ): Promise<boolean>;
}

class PrismaToolExecutionRepository
  implements ToolExecutionRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  async createPending(
    input: CreateToolExecutionInput,
    userId: number,
  ) {
    const agentRun = await this.prisma.agentRun.findFirst({
      where: {
        agentRunId: input.agentRunId,
        userId,
        status: 'RUNNING',
      },
      select: {
        agentRunId: true,
      },
    });

    if (!agentRun) {
      return null;
    }

    return this.prisma.toolExecution.create({
      data: {
        agentRunId: input.agentRunId,
        toolName: input.toolName,
        input: input.input,
        inputSummary: input.inputSummary ?? null,
        status: ToolExecutionStatus.PENDING,
      },
      select: {
        toolExecutionId: true,
        agentRunId: true,
        toolName: true,
        input: true,
        inputSummary: true,
        status: true,
        createdAt: true,
      },
    });
  }

  async findById(
    toolExecutionId: number,
    userId: number,
  ) {
    return this.prisma.toolExecution.findFirst({
      where: {
        toolExecutionId,
        agentRun: {
          userId,
        },
      },
    });
  }

  async listByAgentRun(
    agentRunId: number,
    userId: number,
  ) {
    return this.prisma.toolExecution.findMany({
      where: {
        agentRunId,
        agentRun: {
          userId,
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
    });
  }

  async markRunning(
    toolExecutionId: number,
    userId: number,
  ): Promise<boolean> {
    const result = await this.prisma.toolExecution.updateMany({
      where: {
        toolExecutionId,
        status: ToolExecutionStatus.PENDING,
        agentRun: {
          userId,
        },
      },
      data: {
        status: ToolExecutionStatus.RUNNING,
      },
    });

    return result.count > 0;
  }

  async markSucceeded(
    toolExecutionId: number,
    userId: number,
    resultRef?: string | null,
  ): Promise<boolean> {
    const result = await this.prisma.toolExecution.updateMany({
      where: {
        toolExecutionId,
        status: ToolExecutionStatus.RUNNING,
        agentRun: {
          userId,
        },
      },
      data: {
        status: ToolExecutionStatus.SUCCEEDED,
        resultRef: resultRef ?? null,
        completedAt: new Date(),
      },
    });

    return result.count > 0;
  }

  async markFailed(
    toolExecutionId: number,
    userId: number,
    errorMessage: string,
  ): Promise<boolean> {
    const result = await this.prisma.toolExecution.updateMany({
      where: {
        toolExecutionId,
        status: ToolExecutionStatus.RUNNING,
        agentRun: {
          userId,
        },
      },
      data: {
        status: ToolExecutionStatus.FAILED,
        errorMessage,
        completedAt: new Date(),
      },
    });

    return result.count > 0;
  }

  async markRejected(
    toolExecutionId: number,
    userId: number,
  ): Promise<boolean> {
    const result = await this.prisma.toolExecution.updateMany({
      where: {
        toolExecutionId,
        status: ToolExecutionStatus.PENDING,
        agentRun: {
          userId,
        },
      },
      data: {
        status: ToolExecutionStatus.REJECTED,
        completedAt: new Date(),
      },
    });

    return result.count > 0;
  }
}

export function createToolExecutionRepository(
  prisma: PrismaClient,
): ToolExecutionRepository {
  return new PrismaToolExecutionRepository(prisma);
}
