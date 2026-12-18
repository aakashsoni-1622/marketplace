
import { agentRunRepository } from '../../config/database.js';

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
