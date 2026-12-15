
import type { AIProvider } from '../../providers/ai-provider.interface.js';

import { EMBEDDING_CONFIG } from './embedding.config.js';

import type {
  EmbeddedText,
  EmbeddingBatchResult,
} from './embedding.types.js';

export class EmbeddingService {
  constructor(
    private readonly aiProvider: AIProvider,
  ) {}

  async embedText(text: string): Promise<EmbeddedText> {
    const normalizedText = this.validateText(text);

    const result = await this.aiProvider.createEmbedding(
      normalizedText,
    );

    this.validateEmbedding(result.embedding);

    return {
      index: 0,
      text: normalizedText,
      embedding: result.embedding,
      model: result.model,
      tokenCount: result.tokenCount,
    };
  }

  async embedTexts(
    texts: string[],
  ): Promise<EmbeddingBatchResult> {
    if (!Array.isArray(texts) || texts.length === 0) {
      throw new Error('At least one text is required.');
    }

    const normalizedTexts = texts.map((text) =>
      this.validateText(text),
    );

    const embeddedTexts: EmbeddedText[] = [];

    let totalTokens = 0;
    let model = '';

    // Process texts in manageable batches.
    for (
      let start = 0;
      start < normalizedTexts.length;
      start += EMBEDDING_CONFIG.batchSize
    ) {
      const batch = normalizedTexts.slice(
        start,
        start + EMBEDDING_CONFIG.batchSize,
      );

      const results = await this.aiProvider.createEmbeddings(
        batch,
      );

      if (results.length !== batch.length) {
        throw new Error(
          'Embedding provider returned an unexpected number of results.',
        );
      }

      results.forEach((result, batchIndex) => {
        this.validateEmbedding(result.embedding);

        const originalIndex = start + batchIndex;

        embeddedTexts.push({
          index: originalIndex,
          text: batch[batchIndex]!,
          embedding: result.embedding,
          model: result.model,
          tokenCount: result.tokenCount,
        });

        totalTokens += result.tokenCount;
        model = result.model;
      });
    }

    return {
      embeddings: embeddedTexts,
      totalTexts: embeddedTexts.length,
      totalTokens,
      model,
    };
  }

  private validateText(text: string): string {
    if (typeof text !== 'string') {
      throw new Error('Embedding input must be a string.');
    }

    const normalizedText = text.trim();

    if (!normalizedText) {
      throw new Error('Embedding input cannot be empty.');
    }

    if (
      normalizedText.length >
      EMBEDDING_CONFIG.maxInputCharacters
    ) {
      throw new Error(
        `Embedding input exceeds ${EMBEDDING_CONFIG.maxInputCharacters} characters.`,
      );
    }

    return normalizedText;
  }

  private validateEmbedding(embedding: number[]): void {
    if (
      !Array.isArray(embedding) ||
      embedding.length !== EMBEDDING_CONFIG.dimensions
    ) {
      throw new Error(
        `Expected an embedding with ${EMBEDDING_CONFIG.dimensions} dimensions.`,
      );
    }

    if (!embedding.every(Number.isFinite)) {
      throw new Error(
        'Embedding contains invalid numeric values.',
      );
    }
  }
}
