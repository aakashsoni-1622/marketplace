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
} from '../../config/database.js';

import { checkpointer } from '../../config/checkpointer.js';

import {
  startAgentRun,
  completeAgentRun,
  failAgentRun,
} from './agent-run.service.js';

import { createAssistantToolRuntime } from './assistant-tool-runtime.js';

import { Errors } from '../../shared/errors.js';

import { MessageRole } from '@marketplace/database';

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

    // 9. Persist the assistant response.
    const assistantMessage = await messageRepository.create({
      conversationId: conversation.conversationId,
      userId,
      role: MessageRole.ASSISTANT,
      content: JSON.stringify(result.result),
    });

    // 10. Mark AgentRun as completed.
    const completedRun = await completeAgentRun(
      agentRun.agentRunId,
      userId,
    );

    // 11. Build the complete API response.
    const response = {
      conversationId: conversation.conversationId,
      threadId: conversation.threadId,
      agentRunId: completedRun.agentRunId,
      status: completedRun.status,
      userMessage,
      assistantMessage,
      result: result.result,
    };

    // 12. Save the response for future duplicate requests.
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
    if (agentRunId !== null) {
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