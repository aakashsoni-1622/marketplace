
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

import type {
  AskAssistantRequest,
  CaptureRequest,
} from './assistant.schemas.js';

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

export const processAssistantMessage = async (
  userId: number,
  input: {
    message: string;
    timezone: string;
    limit?: number;
  },
) => {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new Error('Invalid userId');
  }

  const result = await intentAssistantGraph.invoke({
    userId,
    message: input.message,
    timezone: input.timezone,
    limit: input.limit,
    intentModel: '',
    result: null,
  });

  if (!result.result) {
    throw new Error('Assistant graph returned no result');
  }

  return result.result;
};
