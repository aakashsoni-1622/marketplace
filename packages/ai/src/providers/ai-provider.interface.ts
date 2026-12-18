
import type { ZodType } from 'zod';

export type ChatRole =
  | 'system'
  | 'user'
  | 'assistant'
  | 'tool';

export interface ChatToolCall {
  id: string;
  name: string;
  arguments: string;
}

export interface ChatMessage {
  role: ChatRole;
  content: string | null;

  // Present when the assistant requests tool execution.
  toolCalls?: ChatToolCall[];

  // Required for tool-result messages.
  toolCallId?: string;
}

export interface ChatToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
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

export interface ChatCompletionWithToolsOptions
  extends ChatCompletionOptions {
  tools: ChatToolDefinition[];
  toolChoice?: 'auto' | 'none' | 'required';
}

export interface ChatCompletionWithToolsResult
  extends ChatCompletionResult {
  toolCalls: ChatToolCall[];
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

  chatCompletionWithTools(
    options: ChatCompletionWithToolsOptions,
  ): Promise<ChatCompletionWithToolsResult>;

  generateStructured<T>(
    options: StructuredGenerationOptions<T>,
  ): Promise<StructuredGenerationResult<T>>;

  createEmbedding(text: string): Promise<EmbeddingResult>;

  createEmbeddings(texts: string[]): Promise<EmbeddingResult[]>;
}
