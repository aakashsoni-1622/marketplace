
import { AzureOpenAI } from 'openai';

import type {
  AIProvider,
  ChatCompletionOptions,
  ChatCompletionResult,
  EmbeddingResult,
} from '../ai-provider.interface.js';

import { zodResponseFormat } from 'openai/helpers/zod';

import type {
  StructuredGenerationOptions,
  StructuredGenerationResult,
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


  async generateStructured<T>(
    options: StructuredGenerationOptions<T>,
  ): Promise<StructuredGenerationResult<T>> {
    const response = await this.client.chat.completions.parse({
      model: this.config.chatDeployment,

      messages: options.messages,

      response_format: zodResponseFormat(
        options.schema,
        options.schemaName,
      ),

      ...(options.temperature !== undefined && {
        temperature: options.temperature,
      }),

      ...(options.maxCompletionTokens !== undefined && {
        max_completion_tokens: options.maxCompletionTokens,
      }),
    });

    const choice = response.choices[0];

    if (!choice) {
      throw new Error(
        'Azure OpenAI returned no structured completion choices',
      );
    }

    if (choice.message.refusal) {
      throw new Error(
        `Azure OpenAI refused structured generation: ${choice.message.refusal}`,
      );
    }

    const parsed = choice.message.parsed;

    if (parsed === null || parsed === undefined) {
      throw new Error(
        `Azure OpenAI returned no parsed structured output. Finish reason: ${choice.finish_reason}`,
      );
    }

    // Validate again at our application boundary.
    // This protects downstream services from unexpected data.
    const validatedData = options.schema.parse(parsed);

    return {
      data: validatedData,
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

}
