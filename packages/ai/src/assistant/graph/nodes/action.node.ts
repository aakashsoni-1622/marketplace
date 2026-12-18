
import type {
  AIProvider,
  ChatMessage,
} from '../../../providers/ai-provider.interface.js';

import type {
  ToolRegistry,
  ToolExecutionResult,
} from '../../tools/tool-registry.js';

import type {
  AssistantMessageStateType,
  ProposedToolAction,
} from '../assistant.state.js';

const READ_ONLY_TOOLS = new Set([
  'search_notes',
  'search_tasks',
]);

const MAX_TOOL_ROUNDS = 5;

export const createActionNode = (dependencies: {
  aiProvider: AIProvider;
  toolRegistry: ToolRegistry;
}) => {
  const { aiProvider, toolRegistry } = dependencies;

  return async (state: AssistantMessageStateType) => {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: `
You are MemoMind's personal assistant.

Use the available tools to fulfill the user's request.

Rules:
- Use read-only tools to search existing personal information.
- Use write tools only when the user explicitly requests an operation.
- Never invent tool arguments.
- If required information is missing, ask the user for clarification.
- Never claim that a write operation succeeded.
- Write operations will require user approval.
- Use only the tools provided.
`,
      },
      ...state.history,
      {
        role: 'user',
        content: state.message,
      },
    ];

    const toolResults: ToolExecutionResult[] = [];
    const proposedActions: ProposedToolAction[] = [];

    let finalAnswer = '';

    for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
      const response = await aiProvider.chatCompletionWithTools({
        messages,
        tools: toolRegistry.getToolDescriptions(),
        toolChoice: 'auto',
        temperature: 0.2,
      });

      if (response.toolCalls.length === 0) {
        finalAnswer = response.content;
        break;
      }

      messages.push({
        role: 'assistant',
        content: response.content || null,
        toolCalls: response.toolCalls,
      });

      for (const toolCall of response.toolCalls) {
        const tool = toolRegistry.getTool(toolCall.name);

        if (!tool) {
          const errorResult: ToolExecutionResult = {
            toolName: toolCall.name,
            success: false,
            error: `Tool "${toolCall.name}" is not registered`,
          };

          toolResults.push(errorResult);

          messages.push({
            role: 'tool',
            toolCallId: toolCall.id,
            content: JSON.stringify(errorResult),
          });

          continue;
        }

        let parsedInput: unknown;

        try {
          parsedInput = tool.inputSchema.parse(
            JSON.parse(toolCall.arguments),
          );
        } catch (error) {
          const errorResult: ToolExecutionResult = {
            toolName: toolCall.name,
            success: false,
            error:
              error instanceof Error
                ? error.message
                : 'Invalid tool arguments',
          };

          toolResults.push(errorResult);

          messages.push({
            role: 'tool',
            toolCallId: toolCall.id,
            content: JSON.stringify(errorResult),
          });

          continue;
        }

        if (!READ_ONLY_TOOLS.has(toolCall.name)) {
          proposedActions.push({
            toolCallId: toolCall.id,
            toolName: toolCall.name,
            input: parsedInput as Record<string, unknown>,
          });

          messages.push({
            role: 'tool',
            toolCallId: toolCall.id,
            content: JSON.stringify({
              status: 'PENDING_APPROVAL',
              message:
                'This operation requires user approval before execution.',
            }),
          });

          continue;
        }

        const result = await toolRegistry.execute(
          toolCall.name,
          parsedInput,
        );

        toolResults.push(result);

        messages.push({
          role: 'tool',
          toolCallId: toolCall.id,
          content: JSON.stringify(result),
        });
      }

      if (round === MAX_TOOL_ROUNDS - 1) {
        throw new Error(
          'Maximum tool execution rounds exceeded',
        );
      }
    }

    if (proposedActions.length > 0) {
      finalAnswer =
        'I have prepared the requested operation. Please review and approve it before I execute it.';
    }

    return {
      toolMessages: messages,
      toolResults,
      proposedActions,
      pendingApproval: proposedActions.length > 0,
      result: {
        type: 'ACTION' as const,
        data: {
          answer: finalAnswer,
          toolResults,
          proposedActions,
        },
        pendingApproval: proposedActions.length > 0,
      },
    };
  };
};
