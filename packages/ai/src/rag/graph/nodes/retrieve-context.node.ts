import type { HybridRetrievalService } from '../../retrieval/hybrid-retrieval.service.js';

import type { RagSource } from '../../answer/answer.types.js';

export const createRetrieveContextNode = (
  retrievalService: HybridRetrievalService,
) => {
  return async (state: {
    userId: number;
    question: string;
    limit?: number;
  }) => {
    const retrieval = await retrievalService.retrieve({
      userId: state.userId,
      query: state.question,
      limit: state.limit ?? 5,
    });

    const sources: RagSource[] = retrieval.results.map(
      (chunk, index) => ({
        sourceNumber: index + 1,
        chunk,
      }),
    );

    return {
      sources,
      retrievedChunks: retrieval.totalResults,
      retrievalModel: retrieval.model,
    };
  };
};