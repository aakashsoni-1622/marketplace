
import { EmbeddingService } from '../embeddings/embedding.service.js';

import type {
  VectorSearchRepository,
  RetrievalOptions,
  RetrievalResult,
} from './retrieval.types.js';

export class RetrievalService {
  constructor(
    private readonly embeddingService: EmbeddingService,
    private readonly repository: VectorSearchRepository,
  ) {}

  async retrieve(
    userId: number,
    query: string,
    options: RetrievalOptions = {},
  ): Promise<RetrievalResult> {
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new Error('Invalid userId.');
    }

    const normalizedQuery = query.trim();

    if (!normalizedQuery) {
      throw new Error('Search query cannot be empty.');
    }

    if (normalizedQuery.length > 15000) {
      throw new Error('Search query is too long.');
    }

    const limit = options.limit ?? 5;

    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 20
    ) {
      throw new Error('Retrieval limit must be between 1 and 20.');
    }

    // Step 1: Generate an embedding for the question.
    const queryEmbedding =
      await this.embeddingService.embedText(normalizedQuery);

    // Step 2: Search the database using vector similarity.
    const results = await this.repository.searchSimilar({
      userId,
      embedding: queryEmbedding.embedding,
      limit,
    });

    return {
      query: normalizedQuery,
      results,
      totalResults: results.length,
      model: queryEmbedding.model,
    };
  }
}
