import { ChatMessage } from '../../providers/ai-provider.interface.js';
import type { HybridRetrievalService } from '../retrieval/hybrid-retrieval.service.js';

export type RagRetrievalResult = Awaited<
  ReturnType<HybridRetrievalService['retrieve']>
>;

export type RetrievedChunk = RagRetrievalResult['results'][number];

export interface RagAnswerOptions {
  userId: number;
  question: string;
  limit?: number;
  history?: ChatMessage[];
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

export interface RagSource {
  sourceNumber: number;
  chunk: RetrievedChunk;
}