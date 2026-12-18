
import { agentRunRepository, toolExecutionRepository } from '../../config/database.js';
import {
  ToolExecutionStatus,
} from '@marketplace/database';
import { cancelAgentRunFromApproval, failAgentRunFromApproval } from './assistant.service.js';

export async function startAgentRun(input: {
  userId: number;
  conversationId: number;
  threadId: string;
}) {
  return agentRunRepository.createRunning(input);
}

export async function completeAgentRun(
  agentRunId: number,
  userId: number,
) {
  const run = await agentRunRepository.markCompleted(
    agentRunId,
    userId,
  );

  if (!run) {
    throw new Error(
      `Could not complete AgentRun ${agentRunId}`,
    );
  }

  return run;
}

export async function failAgentRun(
  agentRunId: number,
  userId: number,
) {
  const run = await agentRunRepository.markFailed(
    agentRunId,
    userId,
  );

  if (!run) {
    throw new Error(
      `Could not mark AgentRun ${agentRunId} as failed`,
    );
  }

  return run;
}

const STALE_AGENT_RUN_TIMEOUT_MS = 30 * 60 * 1000;

export async function recoverStaleAgentRuns(): Promise<number> {
  const cutoff = new Date(
    Date.now() - STALE_AGENT_RUN_TIMEOUT_MS,
  );

  return agentRunRepository.failStaleRunningRuns(cutoff);
}

export async function waitForAgentRunApproval(
  agentRunId: number,
  userId: number,
) {
  const updated =
    await agentRunRepository.markWaitingForApproval(
      agentRunId,
      userId,
    );

  if (!updated) {
    throw new Error(
      `Could not move AgentRun ${agentRunId} to WAITING_FOR_APPROVAL`,
    );
  }
}


export async function finalizeAgentRunAfterApproval(
  agentRunId: number,
  userId: number,
) {
  const executions = await toolExecutionRepository.listByAgentRun(
    agentRunId,
    userId,
  );

  if (executions.length === 0) {
    throw new Error(
      `AgentRun ${agentRunId} has no tool executions`,
    );
  }

  // Do not finalize while any execution is unresolved.
  const hasUnresolvedExecution = executions.some(
    (execution) =>
      execution.status === ToolExecutionStatus.PENDING ||
      execution.status === ToolExecutionStatus.RUNNING,
  );

  if (hasUnresolvedExecution) {
    return {
      status: 'WAITING_FOR_APPROVAL' as const,
    };
  }

  // A failed execution makes the whole run fail.
  const hasFailedExecution = executions.some(
    (execution) =>
      execution.status === ToolExecutionStatus.FAILED,
  );

  if (hasFailedExecution) {
    const run = await failAgentRunFromApproval(
      agentRunId,
      userId,
    );
    
    return { status: run.status };
  }

  // All rejected: no approved action was executed.
  const hasSucceededExecution = executions.some(
    (execution) =>
      execution.status === ToolExecutionStatus.SUCCEEDED,
  );

  if (!hasSucceededExecution) {
    const run = await cancelAgentRunFromApproval(
      agentRunId,
      userId,
    );

    return { status: run.status };
  }

  // At least one succeeded and all others were resolved.
  const run = await agentRunRepository.markCompletedFromApproval(
    agentRunId,
    userId,
  );

  if (!run) {
    throw new Error(
      `Could not complete AgentRun ${agentRunId}`,
    );
  }

  return { status: run.status };
}