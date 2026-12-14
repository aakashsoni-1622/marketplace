
import { AzureOpenAI } from 'openai';

import type {
  AIProvider,
  ChatCompletionOptions,
  ChatCompletionResult,
  EmbeddingResult,
} from '../ai-provider.interface.js';

import type { AzureOpenAIConfig } from './azure-openai.config.js';

export class AzureOpenAIProvider implements AIProvider {
  private readonly client: AzureOpenAI;

  constructor(private readonly config: AzureOpenAIConfig) {
    this.client = new AzureOpenAI({
      endpoint: config.endpoint,
      apiKey: config.apiKey,
      apiVersion: config.apiVersion,
    });
  }

  // -----------------------------------------------
  // Chat completion
  // -----------------------------------------------

  async chatCompletion(
    options: ChatCompletionOptions,
  ): Promise<ChatCompletionResult> {
    const response = await this.client.chat.completions.create({
      model: this.config.chatDeployment,
      messages: options.messages,
      temperature: options.temperature ?? 0.7,
      ...(options.maxCompletionTokens !== undefined && {
        max_completion_tokens: options.maxCompletionTokens,
      }),
    });

    const choice = response.choices[0];

    if (!choice) {
      throw new Error('Azure OpenAI returned no completion choices');
    }

    return {
      content: choice.message.content ?? '',
      model: response.model,
      finishReason: choice.finish_reason,
      usage: response.usage
        ? {
            promptTokens: response.usage.prompt_tokens,
            completionTokens: response.usage.completion_tokens,
            totalTokens: response.usage.total_tokens,
          }
        : null,
    };
  }

  // -----------------------------------------------
  // Single embedding
  // -----------------------------------------------

  async createEmbedding(
    text: string,
  ): Promise<EmbeddingResult> {
    const results = await this.createEmbeddings([text]);

    const result = results[0];

    if (!result) {
      throw new Error('Azure OpenAI returned no embedding');
    }

    return result;
  }

  // -----------------------------------------------
  // Batch embeddings
  // -----------------------------------------------

  async createEmbeddings(
    texts: string[],
  ): Promise<EmbeddingResult[]> {
    if (texts.length === 0) {
      return [];
    }

    if (texts.some((text) => !text.trim())) {
      throw new Error('Embedding inputs cannot contain empty text');
    }

    const response = await this.client.embeddings.create({
      model: this.config.embeddingDeployment,
      input: texts,
    });

    return response.data
      .sort((a, b) => a.index - b.index)
      .map((item) => ({
        embedding: item.embedding,
        model: response.model,
        tokenCount: response.usage.prompt_tokens,
      }));
  }
}
