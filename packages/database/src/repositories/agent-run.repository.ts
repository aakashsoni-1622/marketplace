
import type { PrismaClient } from '../generated/prisma/client.js';
import {
  AgentRunStatus,
} from '../generated/prisma/enums.js';

export interface CreateAgentRunInput {
  userId: number;
  conversationId: number;
  threadId: string;
}

export interface AgentRunRecord {
  agentRunId: number;
  userId: number;
  conversationId: number;
  threadId: string;
  status: AgentRunStatus;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AgentRunRepository {
  createRunning(input: {
    userId: number;
    conversationId: number;
    threadId: string;
  }): Promise<AgentRunRecord>;

  create(input: CreateAgentRunInput): Promise<AgentRunRecord>;

  findById(
    agentRunId: number,
    userId: number,
  ): Promise<AgentRunRecord | null>;

  markRunning(
    agentRunId: number,
    userId: number,
  ): Promise<AgentRunRecord | null>;

  markCompleted(
    agentRunId: number,
    userId: number,
  ): Promise<AgentRunRecord | null>;

  markFailed(
    agentRunId: number,
    userId: number,
  ): Promise<AgentRunRecord | null>;

  failStaleRunningRuns(
  cutoff: Date,
): Promise<number>;

markWaitingForApproval(
  agentRunId: number,
  userId: number,
): Promise<boolean>;

markCompletedFromApproval(
  agentRunId: number,
  userId: number,
): Promise<AgentRunRecord | null>;

markFailedFromApproval(
  agentRunId: number,
  userId: number,
): Promise<AgentRunRecord | null>;

markCancelledFromApproval(
  agentRunId: number,
  userId: number,
): Promise<AgentRunRecord | null>;
}

class PrismaAgentRunRepository implements AgentRunRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createRunning(input: {
  userId: number;
  conversationId: number;
  threadId: string;
}) {
  return this.prisma.agentRun.create({
    data: {
      ...input,
      status: AgentRunStatus.RUNNING,
      startedAt: new Date(),
    },
  });
}

  async create(
    input: CreateAgentRunInput,
  ): Promise<AgentRunRecord> {
    return this.prisma.agentRun.create({
      data: {
        userId: input.userId,
        conversationId: input.conversationId,
        threadId: input.threadId,
        status: AgentRunStatus.PENDING,
      },
    });
  }

  async findById(
    agentRunId: number,
    userId: number,
  ): Promise<AgentRunRecord | null> {
    return this.prisma.agentRun.findFirst({
      where: {
        agentRunId,
        userId,
      },
    });
  }

  async markRunning(
    agentRunId: number,
    userId: number,
  ): Promise<AgentRunRecord | null> {
    const updated = await this.prisma.agentRun.updateMany({
      where: {
        agentRunId,
        userId,
        status: AgentRunStatus.PENDING,
      },
      data: {
        status: AgentRunStatus.RUNNING,
        startedAt: new Date(),
      },
    });

    if (updated.count === 0) {
      return null;
    }

    return this.findById(agentRunId, userId);
  }

  async markCompleted(
    agentRunId: number,
    userId: number,
  ): Promise<AgentRunRecord | null> {
    const updated = await this.prisma.agentRun.updateMany({
      where: {
        agentRunId,
        userId,
        status: AgentRunStatus.RUNNING,
      },
      data: {
        status: AgentRunStatus.COMPLETED,
        completedAt: new Date(),
      },
    });

    if (updated.count === 0) {
      return null;
    }

    return this.findById(agentRunId, userId);
  }

  async markFailed(
    agentRunId: number,
    userId: number,
  ): Promise<AgentRunRecord | null> {
    const updated = await this.prisma.agentRun.updateMany({
      where: {
        agentRunId,
        userId,
        status: AgentRunStatus.RUNNING,
      },
      data: {
        status: AgentRunStatus.FAILED,
        completedAt: new Date(),
      },
    });

    if (updated.count === 0) {
      return null;
    }

    return this.findById(agentRunId, userId);
  }

  async failStaleRunningRuns(cutoff: Date): Promise<number> {
  const result = await this.prisma.agentRun.updateMany({
    where: {
      status: AgentRunStatus.RUNNING,
      startedAt: {
        lt: cutoff,
      },
    },
    data: {
      status: AgentRunStatus.FAILED,
      completedAt: new Date(),
    },
  });

  return result.count;
}

async markWaitingForApproval(
  agentRunId: number,
  userId: number,
): Promise<boolean> {
  const result = await this.prisma.agentRun.updateMany({
    where: {
      agentRunId,
      userId,
      status: AgentRunStatus.RUNNING,
    },
    data: {
      status: AgentRunStatus.WAITING_FOR_APPROVAL,
    },
  });

  return result.count > 0;
}

async markCompletedFromApproval(
  agentRunId: number,
  userId: number,
): Promise<AgentRunRecord | null> {
  const updated = await this.prisma.agentRun.updateMany({
    where: {
      agentRunId,
      userId,
      status: AgentRunStatus.WAITING_FOR_APPROVAL,
    },
    data: {
      status: AgentRunStatus.COMPLETED,
      completedAt: new Date(),
    },
  });

  if (updated.count === 0) {
    return null;
  }

  return this.findById(agentRunId, userId);
}

async markFailedFromApproval(
  agentRunId: number,
  userId: number,
): Promise<AgentRunRecord | null> {
  const updated = await this.prisma.agentRun.updateMany({
    where: {
      agentRunId,
      userId,
      status: AgentRunStatus.WAITING_FOR_APPROVAL,
    },
    data: {
      status: AgentRunStatus.FAILED,
      completedAt: new Date(),
    },
  });

  if (updated.count === 0) {
    return null;
  }

  return this.findById(agentRunId, userId);
}

async markCancelledFromApproval(
  agentRunId: number,
  userId: number,
): Promise<AgentRunRecord | null> {
  const updated = await this.prisma.agentRun.updateMany({
    where: {
      agentRunId,
      userId,
      status: AgentRunStatus.WAITING_FOR_APPROVAL,
    },
    data: {
      status: AgentRunStatus.CANCELLED,
      completedAt: new Date(),
    },
  });

  if (updated.count === 0) {
    return null;
  }

  return this.findById(agentRunId, userId);
}

}

export function createAgentRunRepository(
  prisma: PrismaClient,
): AgentRunRepository {
  return new PrismaAgentRunRepository(prisma);
}
