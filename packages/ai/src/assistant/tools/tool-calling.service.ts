
import type { AIProvider } from '../../providers/ai-provider.interface.js';
import type { ToolRegistry } from './tool-registry.js';

import type {
  ChatMessage,
  ChatToolDefinition,
} from '../../providers/ai-provider.interface.js';

export class ToolCallingService {
  constructor(
    private readonly aiProvider: AIProvider,
    private readonly toolRegistry: ToolRegistry,
  ) {}

  async execute(input: {
    messages: ChatMessage[];
    maxIterations?: number;
  }) {
    const maxIterations = input.maxIterations ?? 5;

    const messages: ChatMessage[] = [...input.messages];

    const tools: ChatToolDefinition[] =
      this.toolRegistry.getToolDescriptions();

    for (let iteration = 0; iteration < maxIterations; iteration++) {
      const response =
        await this.aiProvider.chatCompletionWithTools({
          messages,
          tools,
          toolChoice: 'auto',
        });

      // No tool call: return the final model response.
      if (response.toolCalls.length === 0) {
        return {
          answer: response.content,
          iterations: iteration + 1,
        };
      }

      // Add the assistant's tool-call message to history.
      messages.push({
        role: 'assistant',
        content: response.content,
        toolCalls: response.toolCalls,
      });

      // Execute each requested tool.
      for (const toolCall of response.toolCalls) {
        let toolInput: unknown;

        try {
          toolInput = JSON.parse(toolCall.arguments);
        } catch {
          messages.push({
            role: 'tool',
            toolCallId: toolCall.id,
            content: JSON.stringify({
              success: false,
              error: 'Invalid JSON arguments',
            }),
          });

          continue;
        }

        const result = await this.toolRegistry.execute(
          toolCall.name,
          toolInput,
        );

        messages.push({
          role: 'tool',
          toolCallId: toolCall.id,
          content: JSON.stringify(result),
        });
      }
    }

    throw new Error(
      `Tool execution exceeded ${maxIterations} iterations`,
    );
  }
}
