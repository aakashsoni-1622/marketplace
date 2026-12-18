import {
  aiProvider,
  EmbeddingService,
  HybridRetrievalService,
} from '@marketplace/ai';

import {
  noteKeywordSearchRepository,
  noteVectorSearchRepository,
} from '../../config/database.js';

const embeddingService = new EmbeddingService(aiProvider);

export const hybridRetrievalService = new HybridRetrievalService(
  embeddingService,
  noteVectorSearchRepository,
  noteKeywordSearchRepository,
);