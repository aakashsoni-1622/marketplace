
import { agentRunRepository } from '../../config/database.js';

export async function startAgentRun(input: {
  userId: number;
  conversationId: number;
  threadId: string;
}) {
  const run = await agentRunRepository.create(input);

  const runningRun = await agentRunRepository.markRunning(
    run.agentRunId,
    input.userId,
  );

  if (!runningRun) {
    throw new Error(
      `Could not start AgentRun ${run.agentRunId}`,
    );
  }

  return runningRun;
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
