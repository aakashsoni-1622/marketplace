
import { AzureOpenAI } from 'openai';

import type {
  AIProvider,
  ChatCompletionOptions,
  ChatCompletionResult,
  EmbeddingResult,
  ChatCompletionWithToolsOptions,
  ChatCompletionWithToolsResult,
  ChatToolCall,
} from '../ai-provider.interface.js';

import type {
  ChatCompletionMessageParam,
} from 'openai/resources/chat/completions';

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
      
messages: options.messages.map(
  (message): ChatCompletionMessageParam => {
    switch (message.role) {
      case 'system':
        return {
          role: 'system',
          content: message.content ?? '',
        };

      case 'user':
        return {
          role: 'user',
          content: message.content ?? '',
        };

      case 'assistant':
        return {
          role: 'assistant',
          content: message.content,
          ...(message.toolCalls?.length
            ? {
                tool_calls: message.toolCalls.map((call) => ({
                  id: call.id,
                  type: 'function',
                  function: {
                    name: call.name,
                    arguments: call.arguments,
                  },
                })),
              }
            : {}),
        };

      case 'tool':
        if (!message.toolCallId) {
          throw new Error(
            'Tool messages must contain toolCallId',
          );
        }

        return {
          role: 'tool',
          tool_call_id: message.toolCallId,
          content: message.content ?? '',
        };

      default:
        throw new Error(
          `Unsupported message role: ${message.role}`,
        );
    }
  },
),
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
  // Chat completion with tool calling
  // -----------------------------------------------

  async chatCompletionWithTools(
    options: ChatCompletionWithToolsOptions,
  ): Promise<ChatCompletionWithToolsResult> {
    const response = await this.client.chat.completions.create({
      model: this.config.chatDeployment,

      messages: options.messages.map((message) => {
        if (message.role === 'tool') {
          if (!message.toolCallId) {
            throw new Error(
              'Tool messages must contain toolCallId',
            );
          }

          return {
            role: 'tool' as const,
            tool_call_id: message.toolCallId,
            content: message.content ?? '',
          };
        }

        if (message.role === 'assistant' && message.toolCalls) {
          return {
            role: 'assistant' as const,
            content: message.content,
            tool_calls: message.toolCalls.map((call) => ({
              id: call.id,
              type: 'function' as const,
              function: {
                name: call.name,
                arguments: call.arguments,
              },
            })),
          };
        }

        if (message.role === 'assistant') {
          return {
            role: 'assistant' as const,
            content: message.content,
          };
        }

        return {
          role: message.role,
          content: message.content ?? '',
        };
      }),

      tools: options.tools.map((tool) => ({
        type: 'function' as const,
        function: {
          name: tool.name,
          description: tool.description,
          parameters: tool.parameters,
          strict: false,
        },
      })),

      tool_choice: options.toolChoice ?? 'auto',

      temperature: options.temperature ?? 0.2,

      ...(options.maxCompletionTokens !== undefined && {
        max_completion_tokens: options.maxCompletionTokens,
      }),
    });

    const choice = response.choices[0];

    if (!choice) {
      throw new Error(
        'Azure OpenAI returned no tool completion choices',
      );
    }

    const toolCalls: ChatToolCall[] =
      choice.message.tool_calls
        ?.filter((call) => call.type === 'function')
        .map((call) => ({
          id: call.id,
          name: call.function.name,
          arguments: call.function.arguments,
        })) ?? [];

    return {
      content: choice.message.content ?? '',
      toolCalls,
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

      
messages: options.messages.map(
  (message): ChatCompletionMessageParam => {
    switch (message.role) {
      case 'system':
        return {
          role: 'system',
          content: message.content ?? '',
        };

      case 'user':
        return {
          role: 'user',
          content: message.content ?? '',
        };

      case 'assistant':
        return {
          role: 'assistant',
          content: message.content,
          ...(message.toolCalls?.length
            ? {
                tool_calls: message.toolCalls.map((call) => ({
                  id: call.id,
                  type: 'function',
                  function: {
                    name: call.name,
                    arguments: call.arguments,
                  },
                })),
              }
            : {}),
        };

      case 'tool':
        if (!message.toolCallId) {
          throw new Error(
            'Tool messages must contain toolCallId',
          );
        }

        return {
          role: 'tool',
          tool_call_id: message.toolCallId,
          content: message.content ?? '',
        };

      default:
        throw new Error(
          `Unsupported message role: ${message.role}`,
        );
    }
  },
),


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
