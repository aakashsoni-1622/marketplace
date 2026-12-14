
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

export interface AIProvider {
  chatCompletion(
    options: ChatCompletionOptions,
  ): Promise<ChatCompletionResult>;

  createEmbedding(
    text: string,
  ): Promise<EmbeddingResult>;

  createEmbeddings(
    texts: string[],
  ): Promise<EmbeddingResult[]>;
}
