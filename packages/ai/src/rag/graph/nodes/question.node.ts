
import type {
  AIProvider,
  ChatMessage,
} from '../../../providers/ai-provider.interface.js';

import type { RagAnswerOptions } from '../../../rag/answer/answer.types.js';

import type { ToolRegistry } from '../../../assistant/tools/tool-registry.js';
const READ_ONLY_TOOLS = new Set([
  'search_notes',
  'search_tasks',
]);

const MAX_TOOL_ROUNDS = 3;

interface QuestionNodeDependencies {
  aiProvider: AIProvider;
  toolRegistry: ToolRegistry;
  answerQuestion: (input: RagAnswerOptions) => Promise<unknown>;
}

interface QuestionNodeState {
  userId: number;
  message: string;
  limit?: number;
  history: ChatMessage[];
}

export const createQuestionNode = (
  dependencies: QuestionNodeDependencies,
) => {
  return async (state: QuestionNodeState) => {
    const availableTools = dependencies.toolRegistry
      .getToolDescriptions()
      .filter((tool) => READ_ONLY_TOOLS.has(tool.name));

    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: `
You are MemoMind, a personal knowledge assistant.

You can answer questions using:
1. The user's personal notes and tasks through read-only tools.
2. The knowledge retrieval system when personal data is not required.

Rules:
- Use search_notes when the user asks about information in their saved notes.
- Use search_tasks when the user asks about their tasks or task status.
- You may use both tools when necessary.
- Never invent notes or tasks.
- If a tool returns no results, clearly say that no matching records were found.
- Do not attempt to create, update, delete, complete, or modify anything.
- If personal data is not required, answer using the provided knowledge retrieval context.
- Keep answers clear and concise.
        `.trim(),
      },
      ...state.history,
      {
        role: 'user',
        content: state.message,
      },
    ];

    const toolResults: unknown[] = [];

    for (let iteration = 0; iteration < MAX_TOOL_ROUNDS; iteration++) {
      const response = await dependencies.aiProvider.chatCompletionWithTools({
        messages,
        tools: availableTools,
        toolChoice: 'auto',
        temperature: 0.2,
      });

      if (response.toolCalls.length === 0) {
        return {
          result: {
            type: 'QUESTION' as const,
            data: response.content,
          },
          toolResults,
        };
      }

      messages.push({
        role: 'assistant',
        content: response.content || null,
        toolCalls: response.toolCalls,
      });

      for (const toolCall of response.toolCalls) {
        if (!READ_ONLY_TOOLS.has(toolCall.name)) {
          messages.push({
            role: 'tool',
            toolCallId: toolCall.id,
            content: JSON.stringify({
              success: false,
              error: 'This tool is not permitted in question mode.',
            }),
          });

          continue;
        }

        let rawInput: unknown;

        try {
          rawInput = JSON.parse(toolCall.arguments);
        } catch {
          messages.push({
            role: 'tool',
            toolCallId: toolCall.id,
            content: JSON.stringify({
              success: false,
              error: 'Invalid tool arguments.',
            }),
          });

          continue;
        }

        const executionResult =
          await dependencies.toolRegistry.execute(
            toolCall.name,
            rawInput,
          );

        toolResults.push(executionResult);

        messages.push({
          role: 'tool',
          toolCallId: toolCall.id,
          content: JSON.stringify(executionResult),
        });
      }
    }

    // If the model did not finish its tool-calling cycle,
    // fall back to the existing RAG answer service.
    const answer = await dependencies.answerQuestion({
      userId: state.userId,
      question: state.message,
      limit: state.limit,
      history: state.history,
    });

    return {
      result: {
        type: 'QUESTION' as const,
        data: answer,
      },
      toolResults,
    };
  };
};
