
import {
  aiProvider,
  CaptureExtractionService,
  EmbeddingService,
  HybridRetrievalService,
  AnswerGenerationService,
  CitationValidationService,
  IntentClassificationService,
  createAssistantGraph,
  createIntentAssistantGraph,
  RagAnswerService,
} from '@marketplace/ai';
import {
  noteKeywordSearchRepository,
  noteVectorSearchRepository,
} from '../../config/database.js';
import { checkpointer } from '../../config/checkpointer.js';

import type {
  AskAssistantRequest,
  CaptureRequest,
} from './assistant.schemas.js';

import {
  conversationRepository,
  messageRepository,
} from '../../config/database.js';

import {
  startAgentRun,
  completeAgentRun,
  failAgentRun,
} from './agent-run.service.js';

import { Errors } from '../../shared/errors.js';

import { MessageRole } from '@marketplace/database';

import type { ChatMessage } from '@marketplace/ai';

import type { AssistantMessageRequest } from './assistant.schemas.js';

const captureExtractionService = new CaptureExtractionService(
  aiProvider,
);

const embeddingService = new EmbeddingService(aiProvider);
const hybridRetrievalService = new HybridRetrievalService(
  embeddingService,
  noteVectorSearchRepository,
  noteKeywordSearchRepository,
);

const answerGenerationService = new AnswerGenerationService(
  aiProvider,
);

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

const intentAssistantGraph = createIntentAssistantGraph({
  intentClassificationService,
  captureExtractionService,
  answerQuestion: (input) => ragAnswerService.answer(input),
  checkpointer,
});


export const previewCapture = async (
  input: CaptureRequest,
) => {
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

export const processAssistantMessage = async (
  userId: number,
  input: AssistantMessageRequest,
) => {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw Errors.badRequest('Invalid user');
  }

  // 1. Find or create the conversation.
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

  // 2. Save the current user message.
  const userMessage = await messageRepository.create({
    conversationId: conversation.conversationId,
    userId,
    role: MessageRole.USER,
    content: input.message,
  });

  // 3. Load previous conversation messages.
  const history = await loadConversationHistory(
    conversation.conversationId,
    userId,
    userMessage.messageId,
  );

  
  let agentRunId: number | null = null;
  

  try {

    // Create and start an execution record.
  const agentRun = await startAgentRun({
    userId,
    conversationId: conversation.conversationId,
    threadId: conversation.threadId,
  });

  agentRunId = agentRun.agentRunId;

    // Execute the assistant graph.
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

    // Persist the assistant response.
    const assistantMessage = await messageRepository.create({
      conversationId: conversation.conversationId,
      userId,
      role: MessageRole.ASSISTANT,
      content: JSON.stringify(result.result),
    });

    // Mark execution completed after response persistence.
    const completedRun = await completeAgentRun(
      agentRun.agentRunId,
      userId,
    );

    return {
      conversationId: conversation.conversationId,
      threadId: conversation.threadId,
      agentRunId: completedRun.agentRunId,
      status: completedRun.status,
      userMessage,
      assistantMessage,
      result: result.result,
    };
  } catch (error) {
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

    throw error;
  }

};