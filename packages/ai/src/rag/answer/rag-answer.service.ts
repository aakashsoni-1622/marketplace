import { AIProvider } from '../../providers/ai-provider.interface.js';
import type { HybridRetrievalService } from '../retrieval/hybrid-retrieval.service.js';

import { ragAnswerSchema } from './answer.schemas.js';
import { buildRagAnswerPrompt } from './prompts/rag-answer.prompt.js';

export interface RagAnswerOptions {
  userId: number;
  question: string;
  limit?: number;
}

export interface RagCitation {
  sourceNumber: number;
  noteId: number;
  chunkId: number;
  chunkIndex: number;
  title: string;
  excerpt: string;
}

export interface RagAnswerResult {
  question: string;
  answer: string;
  citations: RagCitation[];
  insufficientContext: boolean;
  metadata: {
    model: string;
    retrievedChunks: number;
  };
}

export class RagAnswerService {
  constructor(
    private readonly aiProvider: AIProvider,
    private readonly retrievalService: HybridRetrievalService,
  ) {}

  async answer(
    options: RagAnswerOptions,
  ): Promise<RagAnswerResult> {
    const question = options.question.trim();

    if (!Number.isInteger(options.userId) || options.userId <= 0) {
      throw new Error('Invalid userId');
    }

    if (!question) {
      throw new Error('Question cannot be empty');
    }

    if (question.length > 15000) {
      throw new Error('Question is too long');
    }

    const retrieval = await this.retrievalService.retrieve({
      userId: options.userId,
      query: question,
      limit: options.limit ?? 5,
    });

    // Do not ask the model to answer without any retrieved evidence.
    if (retrieval.results.length === 0) {
      return {
        question,
        answer: "I couldn't find relevant information in your saved notes.",
        citations: [],
        insufficientContext: true,
        metadata: {
          model: retrieval.model,
          retrievedChunks: 0,
        },
      };
    }

    const sources = retrieval.results.map((chunk, index) => ({
      sourceNumber: index + 1,
      chunk,
    }));

    const messages = buildRagAnswerPrompt({
      question,
      sources: sources.map(({ sourceNumber, chunk }) => ({
        sourceNumber,
        title: chunk.noteTitle,
        content: chunk.content,
      })),
    });

    const generated = await this.aiProvider.generateStructured({
      messages,
      schema: ragAnswerSchema,
      schemaName: 'memo_mind_rag_answer',
      temperature: 0.2,
      maxCompletionTokens: 1200,
    });

    // Only allow citations that correspond to retrieved sources.
    const validSourceNumbers = new Set(
      sources.map((source) => source.sourceNumber),
    );

    const citedNumbers = [
      ...new Set(generated.data.citedSourceNumbers),
    ].filter((number) => validSourceNumbers.has(number));

    const citations: RagCitation[] = citedNumbers.map((number) => {
      const source = sources[number - 1];
      const chunk = source.chunk;

      return {
        sourceNumber: number,
        noteId: chunk.noteId,
        chunkId: chunk.chunkId,
        chunkIndex: chunk.chunkIndex,
        title: chunk.noteTitle,
        excerpt: chunk.content,
      };
    });

    return {
      question,
      answer: generated.data.answer,
      citations,
      insufficientContext: generated.data.insufficientContext,
      metadata: {
        model: generated.model,
        retrievedChunks: retrieval.totalResults,
      },
    };
  }
}