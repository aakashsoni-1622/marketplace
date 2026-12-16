
import {
  aiProvider,
  CaptureExtractionService,
  EmbeddingService,
  RagAnswerService,
  HybridRetrievalService,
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

const ragAnswerService = new RagAnswerService(
  aiProvider,
  hybridRetrievalService,
);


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
  return ragAnswerService.answer({
    userId,
    question: input.question,
    limit: input.limit,
  });
};
