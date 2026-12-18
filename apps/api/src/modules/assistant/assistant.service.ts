import { createHash } from 'node:crypto';

import {
  aiProvider,
  CaptureExtractionService,
  AnswerGenerationService,
  CitationValidationService,
  IntentClassificationService,
  createAssistantGraph,
  createIntentAssistantGraph,
  RagAnswerService,
} from '@marketplace/ai';

import type { ChatMessage } from '@marketplace/ai';
import type {
  AskAssistantRequest,
  CaptureRequest,
  AssistantMessageRequest,
} from './assistant.schemas.js';

import { hybridRetrievalService } from './assistant-dependencies.js';

import {
  assistantRequestRepository,
  conversationRepository,
  messageRepository,
  toolExecutionRepository,
  agentRunRepository,
} from '../../config/database.js';

import { checkpointer } from '../../config/checkpointer.js';

import {
  startAgentRun,
  completeAgentRun,
  failAgentRun,
  waitForAgentRunApproval,
  finalizeAgentRunAfterApproval
} from './agent-run.service.js';

import { createAssistantToolRuntime } from './assistant-tool-runtime.js';

import { Errors } from '../../shared/errors.js';

import { MessageRole, ToolExecutionStatus, } from '@marketplace/database';

// -----------------------------------------------------------------------------
// Shared AI services
// -----------------------------------------------------------------------------

const captureExtractionService = new CaptureExtractionService(aiProvider);

const answerGenerationService = new AnswerGenerationService(aiProvider);

const citationValidationService = new CitationValidationService();

const assistantGraph = createAssistantGraph({
  retrievalService: hybridRetrievalService,
  answerGenerationService,
  citationValidationService,
});

const intentClassificationService = new IntentClassificationService(
  aiProvider,
);

const ragAnswerService = new RagAnswerService(
  aiProvider,
  hybridRetrievalService,
);

// -----------------------------------------------------------------------------
// Create a user-scoped assistant graph
// -----------------------------------------------------------------------------

const createGraphForUser = (userId: number) => {
  const { registry: toolRegistry } = createAssistantToolRuntime(userId);

  return createIntentAssistantGraph({
    intentClassificationService,
    captureExtractionService,
    answerQuestion: (input) => ragAnswerService.answer(input),
    aiProvider,
    toolRegistry,
    checkpointer,
  });
};

// -----------------------------------------------------------------------------
// Capture preview
// -----------------------------------------------------------------------------

export const previewCapture = async (input: CaptureRequest) => {
  const result = await captureExtractionService.extract({
    text: input.text,
    timezone: input.timezone,
  });

  return {
    extraction: result.extraction,
    metadata: {
      model: result.model,
      usage: result.usage,
    },
  };
};

// -----------------------------------------------------------------------------
// Simple assistant graph
// -----------------------------------------------------------------------------

export const askAssistant = async (
  userId: number,
  input: AskAssistantRequest,
) => {
  const result = await assistantGraph.invoke({
    userId,
    question: input.question,
    limit: input.limit,

    sources: [],
    retrievedChunks: 0,
    retrievalModel: '',

    generatedAnswer: {
      answer: '',
      citedSourceNumbers: [],
      insufficientContext: false,
      model: '',
    },

    result: null,
  });

  if (!result.result) {
    throw new Error('Assistant graph returned no answer');
  }

  return result.result;
};

// -----------------------------------------------------------------------------
// Conversation history
// -----------------------------------------------------------------------------

const loadConversationHistory = async (
  conversationId: number,
  userId: number,
  currentMessageId: number,
  historyLimit = 20,
): Promise<ChatMessage[]> => {
  const totalMessages = await messageRepository.countByConversation(
    conversationId,
    userId,
  );

  // Fetch the most recent messages, including the current message.
  const offset = Math.max(0, totalMessages - historyLimit - 1);

  const messages = await messageRepository.findManyByConversation(
    conversationId,
    userId,
    historyLimit + 1,
    offset,
  );

  return messages
    .filter((message) => message.messageId !== currentMessageId)
    .filter(
      (message) =>
        message.role === MessageRole.USER ||
        message.role === MessageRole.ASSISTANT,
    )
    .map((message) => ({
      role:
        message.role === MessageRole.USER
          ? 'user'
          : 'assistant',
      content: message.content,
    }));
};

// -----------------------------------------------------------------------------
// Idempotency request hash
// -----------------------------------------------------------------------------

const createAssistantRequestHash = (
  input: AssistantMessageRequest,
): string => {
  const normalizedInput = JSON.stringify({
    conversationId: input.conversationId ?? null,
    message: input.message.trim(),
    timezone: input.timezone,
    limit: input.limit ?? null,
  });

  return createHash('sha256')
    .update(normalizedInput)
    .digest('hex');
};

// -----------------------------------------------------------------------------
// Process assistant message
// -----------------------------------------------------------------------------

export const processAssistantMessage = async (
  userId: number,
  input: AssistantMessageRequest,
  idempotencyKey: string,
) => {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw Errors.badRequest('Invalid user');
  }

  if (
    !idempotencyKey ||
    idempotencyKey.length > 255 ||
    idempotencyKey.trim().length === 0
  ) {
    throw Errors.badRequest('Invalid Idempotency-Key');
  }

  // 1. Generate a hash of the incoming request.
  const requestHash = createAssistantRequestHash(input);

  // 2. Claim the idempotency key before doing any work.
  try {
    await assistantRequestRepository.claim({
      userId,
      idempotencyKey,
      requestHash,
    });
  } catch (error) {
    // A unique constraint violation means this key already exists.
    const isUniqueConstraintError =
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002';

    if (!isUniqueConstraintError) {
      throw error;
    }

    const existingRequest =
      await assistantRequestRepository.findByKey(
        userId,
        idempotencyKey,
      );

    if (!existingRequest) {
      throw error;
    }

    // The same key cannot be reused for a different request.
    if (existingRequest.requestHash !== requestHash) {
      throw Errors.conflict(
        'Idempotency key was already used with a different request',
      );
    }

    // Return the original response for completed requests.
    if (existingRequest.status === 'COMPLETED') {
      if (!existingRequest.response) {
        throw new Error(
          'Completed assistant request has no stored response',
        );
      }

      return existingRequest.response;
    }

    // Do not execute an already-processing or failed request again.
    throw Errors.conflict(
      existingRequest.status === 'PROCESSING'
        ? 'This assistant request is already being processed'
        : 'This assistant request previously failed. Please submit a new request with a new idempotency key.',
    );
  }

  // From this point, this request owns the idempotency key.
  let agentRunId: number | null = null;
let waitingForApproval = false;
  try {
    // 3. Find or create the conversation.
    let conversation;

    if (input.conversationId !== undefined) {
      conversation = await conversationRepository.findById(
        input.conversationId,
        userId,
      );

      if (!conversation) {
        throw Errors.notFound('Conversation not found');
      }
    } else {
      conversation = await conversationRepository.create({
        userId,
        title: input.message.slice(0, 80),
      });
    }

    // 4. Save the user message.
    const userMessage = await messageRepository.create({
      conversationId: conversation.conversationId,
      userId,
      role: MessageRole.USER,
      content: input.message,
    });

    // 5. Load previous conversation history.
    const history = await loadConversationHistory(
      conversation.conversationId,
      userId,
      userMessage.messageId,
    );

    // 6. Create and start the AgentRun.
    const agentRun = await startAgentRun({
      userId,
      conversationId: conversation.conversationId,
      threadId: conversation.threadId,
    });

    agentRunId = agentRun.agentRunId;

    // 7. Create the graph with this user's tools.
    const intentAssistantGraph = createGraphForUser(userId);

    // 8. Execute the assistant graph.
    const result = await intentAssistantGraph.invoke(
      {
        userId,
        message: input.message,
        timezone: input.timezone,
        limit: input.limit,
        history,
        intentModel: '',
        result: null,
      },
      {
        configurable: {
          thread_id: conversation.threadId,
        },
      },
    );

    if (!result.result) {
      throw new Error('Assistant graph returned no result');
    }

        // 9. Persist any proposed write actions for user approval.
    const proposedActions = result.proposedActions ?? [];

    const pendingExecutions = [];

    for (const action of proposedActions) {
      const execution = await toolExecutionRepository.createPending(
        {
          agentRunId: agentRun.agentRunId,
          toolName: action.toolName,
          input: JSON.parse(JSON.stringify(action.input)),
          inputSummary: JSON.stringify(action.input),
        },
        userId,
      );

      if (!execution) {
    throw new Error(
      `Could not create pending ToolExecution for ${action.toolName}`,
    );
  }

      pendingExecutions.push(execution);
    }

    // 10. Move the AgentRun to the appropriate state.
    waitingForApproval = pendingExecutions.length > 0;

    if (waitingForApproval) {
      await waitForAgentRunApproval(
        agentRun.agentRunId,
        userId,
      );
    }

    const completedRun = waitingForApproval
      ? null
      : await completeAgentRun(agentRun.agentRunId, userId);

    // 11. Persist the assistant response.
    const assistantMessage = await messageRepository.create({
      conversationId: conversation.conversationId,
      userId,
      role: MessageRole.ASSISTANT,
      content: JSON.stringify({
        ...result.result,
        pendingExecutions: pendingExecutions.map((execution) => ({
          toolExecutionId: execution.toolExecutionId,
          toolName: execution.toolName,
          status: execution.status,
        })),
      }),
    });

    // 12. Build the API response.
    const response = {
      conversationId: conversation.conversationId,
      threadId: conversation.threadId,
      agentRunId: agentRun.agentRunId,
      status: waitingForApproval
        ? 'WAITING_FOR_APPROVAL'
        : completedRun!.status,
      userMessage,
      assistantMessage,
      result: result.result,
      pendingExecutions,
    };

    // 13. Save the response for future duplicate requests.
    const completion = await assistantRequestRepository.complete(
      userId,
      idempotencyKey,
      response,
    );

    if (completion.count !== 1) {
      throw new Error(
        'Could not mark AssistantRequest as COMPLETED',
      );
    }

    return response;
  } catch (error) {
    // 13. Mark AgentRun as failed if it was created.
    if (agentRunId !== null && !waitingForApproval) {
      try {
        await failAgentRun(agentRunId, userId);
      } catch (failureError) {
        console.error(
          `Failed to mark AgentRun ${agentRunId} as FAILED:`,
          failureError,
        );
      }
    }

    // 14. Mark the idempotency request as failed.
    try {
      await assistantRequestRepository.fail(
        userId,
        idempotencyKey,
      );
    } catch (failureError) {
      console.error(
        'Failed to mark AssistantRequest as FAILED:',
        failureError,
      );
    }

    throw error;
  }
};

export const rejectToolExecution = async (
  userId: number,
  toolExecutionId: number,
) => {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw Errors.badRequest('Invalid user');
  }

  if (
    !Number.isInteger(toolExecutionId) ||
    toolExecutionId <= 0
  ) {
    throw Errors.badRequest('Invalid tool execution ID');
  }

  // Find the execution within the authenticated user's scope.
  const execution = await toolExecutionRepository.findById(
    toolExecutionId,
    userId,
  );

  if (!execution) {
    throw Errors.notFound('Tool execution not found');
  }

  // Only pending executions can be rejected.
  if (execution.status !== 'PENDING') {
    throw Errors.conflict(
      `Cannot reject a tool execution with status ${execution.status}`,
    );
  }

  const rejected = await toolExecutionRepository.markRejected(
    toolExecutionId,
    userId,
  );

  if (!rejected) {
    throw Errors.conflict(
      'Tool execution could not be rejected. Its status may have changed.',
    );
  }

  const runFinalization = await finalizeAgentRunAfterApproval(
  execution.agentRunId,
  userId,
);

  return {
    toolExecutionId,
    status: 'REJECTED',
    toolName: execution.toolName,
    agentRunId: execution.agentRunId,
    agentRunStatus: runFinalization.status,
  };
};

export const approveToolExecution = async (
  userId: number,
  toolExecutionId: number,
) => {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw Errors.badRequest('Invalid user');
  }

  if (
    !Number.isInteger(toolExecutionId) ||
    toolExecutionId <= 0
  ) {
    throw Errors.badRequest('Invalid tool execution ID');
  }

  // 1. Load the execution within the authenticated user's scope.
  const execution = await toolExecutionRepository.findById(
    toolExecutionId,
    userId,
  );

  if (!execution) {
    throw Errors.notFound('Tool execution not found');
  }

  if (execution.status !== ToolExecutionStatus.PENDING) {
    throw Errors.conflict(
      `Cannot approve execution with status ${execution.status}`,
    );
  }

  // 2. Verify that its AgentRun is waiting for approval.
  const agentRun = await agentRunRepository.findById(
    execution.agentRunId,
    userId,
  );

  if (!agentRun || agentRun.status !== 'WAITING_FOR_APPROVAL') {
    throw Errors.conflict(
      'AgentRun is not waiting for approval',
    );
  }

  // 3. Build this authenticated user's tool registry.
  const { registry } = createAssistantToolRuntime(userId);

  const tool = registry.getTool(execution.toolName);

  if (!tool) {
    throw Errors.badRequest(
      `Unknown assistant tool: ${execution.toolName}`,
    );
  }

  if (!execution.input || typeof execution.input !== 'object' || Array.isArray(execution.input)) {
    throw Errors.badRequest('Invalid stored tool input');
  }

  // 4. Validate the stored arguments before executing.
  const parsedInput = tool.inputSchema.safeParse(execution.input);

  if (!parsedInput.success) {
    throw Errors.badRequest('Stored tool input failed validation');
  }

  // 5. Claim the execution so another request cannot execute it.
  const claimed = await toolExecutionRepository.markRunning(
    toolExecutionId,
    userId,
  );

  if (!claimed) {
    throw Errors.conflict(
      'Tool execution is no longer pending',
    );
  }

  try {
    // 6. Execute the exact approved tool.
    const result = await registry.execute(
      execution.toolName,
      parsedInput.data,
    );

    if (!result.success) {
      await toolExecutionRepository.markFailed(
        toolExecutionId,
        userId,
        result.error ?? 'Tool execution failed',
      );

      throw Errors.internal(
        'Approved tool execution failed',
      );
    }

    // 7. Persist the successful execution.
    const succeeded = await toolExecutionRepository.markSucceeded(
      toolExecutionId,
      userId,
      JSON.stringify(result.result),
    );

    if (!succeeded) {
      throw new Error('Could not persist tool execution result');
    }

    const runFinalization = await finalizeAgentRunAfterApproval(
  execution.agentRunId,
  userId,
);
    return {
      toolExecutionId,
      agentRunId: execution.agentRunId,
      toolName: execution.toolName,
      status: ToolExecutionStatus.SUCCEEDED,
      result: result.result,
      agentRunStatus: runFinalization.status,
    };
  } catch (error) {
    // Preserve an already-recorded FAILED status.
    const current = await toolExecutionRepository.findById(
      toolExecutionId,
      userId,
    );

    if (current?.status === ToolExecutionStatus.RUNNING) {
      await toolExecutionRepository.markFailed(
        toolExecutionId,
        userId,
        error instanceof Error ? error.message : 'Unknown error',
      );
    }

    throw error;
  }
};

export async function failAgentRunFromApproval(
  agentRunId: number,
  userId: number,
) {
  const run = await agentRunRepository.markFailedFromApproval(
    agentRunId,
    userId,
  );

  if (!run) {
    throw new Error(
      `Could not mark AgentRun ${agentRunId} as FAILED`,
    );
  }

  return run;
}

export async function cancelAgentRunFromApproval(
  agentRunId: number,
  userId: number,
) {
  const run = await agentRunRepository.markCancelledFromApproval(
    agentRunId,
    userId,
  );

  if (!run) {
    throw new Error(
      `Could not mark AgentRun ${agentRunId} as CANCELLED`,
    );
  }

  return run;
}