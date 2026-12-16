import type { EmbeddingService } from '../embeddings/embedding.service.js';

import type {
  RetrievedChunk,
  VectorSearchRepository,
  KeywordSearchRepository,
} from './retrieval.types.js';

export interface HybridRetrievalOptions {
  userId: number;
  query: string;
  limit?: number;
}

export interface HybridRetrievedChunk extends RetrievedChunk {
  rrfScore: number;
  semanticRank: number | null;
  keywordRank: number | null;
}

export interface HybridRetrievalResult {
  query: string;
  results: HybridRetrievedChunk[];
  totalResults: number;
  model: string;
}

export class HybridRetrievalService {
  private readonly rrfConstant = 60;

  constructor(
    private readonly embeddingService: EmbeddingService,
    private readonly vectorRepository: VectorSearchRepository,
    private readonly keywordRepository: KeywordSearchRepository,
  ) {}

  async retrieve(
    options: HybridRetrievalOptions,
  ): Promise<HybridRetrievalResult> {
    const { userId, query } = options;
    const limit = options.limit ?? 5;

    if (!Number.isInteger(userId) || userId <= 0) {
      throw new Error('Invalid userId');
    }

    const normalizedQuery = query.trim();

    if (!normalizedQuery) {
      throw new Error('Search query cannot be empty');
    }

    if (normalizedQuery.length > 15000) {
      throw new Error('Search query is too long');
    }

    if (!Number.isInteger(limit) || limit < 1 || limit > 20) {
      throw new Error('Limit must be between 1 and 20');
    }

    // Fetch more candidates than the final result count.
    const candidateLimit = Math.min(limit * 4, 50);

    // Run semantic and keyword retrieval concurrently.
    const [embeddedQuery, keywordResults] = await Promise.all([
      this.embeddingService.embedText(normalizedQuery),
      this.keywordRepository.searchByKeyword({
        userId,
        query: normalizedQuery,
        limit: candidateLimit,
      }),
    ]);

    const semanticResults =
      await this.vectorRepository.searchSimilar({
        userId,
        embedding: embeddedQuery.embedding,
        limit: candidateLimit,
      });

    const merged = new Map<number, HybridRetrievedChunk>();

    const addResults = (
      results: RetrievedChunk[],
      type: 'semantic' | 'keyword',
    ) => {
      results.forEach((chunk, index) => {
        const rank = index + 1;

        const existing = merged.get(chunk.chunkId);

        const item: HybridRetrievedChunk = existing ?? {
          ...chunk,
          rrfScore: 0,
          semanticRank: null,
          keywordRank: null,
        };

        item.rrfScore += 1 / (this.rrfConstant + rank);

        if (type === 'semantic') {
          item.semanticRank = rank;
        } else {
          item.keywordRank = rank;
        }

        merged.set(chunk.chunkId, item);
      });
    };

    addResults(semanticResults, 'semantic');
    addResults(keywordResults, 'keyword');

    const results = [...merged.values()]
      .sort((a, b) => b.rrfScore - a.rrfScore)
      .slice(0, limit);

    return {
      query: normalizedQuery,
      results,
      totalResults: results.length,
      model: embeddedQuery.model,
    };
  }
}