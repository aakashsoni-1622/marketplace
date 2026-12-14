
import type { ZodType } from 'zod';

export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface ChatCompletionOptions {
  messages: ChatMessage[];
  temperature?: number;
  maxCompletionTokens?: number;
}

export interface ChatCompletionResult {
  content: string;
  model: string;
  finishReason: string | null;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  } | null;
}

export interface EmbeddingResult {
  embedding: number[];
  model: string;
  tokenCount: number;
}

export interface StructuredGenerationOptions<T> {
  messages: ChatMessage[];
  schema: ZodType<T>;
  schemaName: string;
  temperature?: number;
  maxCompletionTokens?: number;
}

export interface StructuredGenerationResult<T> {
  data: T;
  model: string;
  finishReason: string | null;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  } | null;
}

export interface AIProvider {
  chatCompletion(
    options: ChatCompletionOptions,
  ): Promise<ChatCompletionResult>;

  generateStructured<T>(
    options: StructuredGenerationOptions<T>,
  ): Promise<StructuredGenerationResult<T>>;

  createEmbedding(
    text: string,
  ): Promise<EmbeddingResult>;

  createEmbeddings(
    texts: string[],
  ): Promise<EmbeddingResult[]>;
}
