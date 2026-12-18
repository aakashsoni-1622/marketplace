
import { Annotation } from '@langchain/langgraph';

import type { ChatMessage } from '../../providers/ai-provider.interface.js';
import type { AssistantIntent } from '../intent/intent.schemas.js';

export interface ProposedToolAction {
  toolCallId: string;
  toolName: string;
  input: Record<string, unknown>;
}

export type AssistantMessageResult =
  | {
      type: 'QUESTION';
      data: unknown;
    }
  | {
      type: 'CAPTURE';
      data: {
        extraction: unknown;
        metadata: {
          model: string;
          usage: unknown;
        };
      };
    }
  | {
      type: 'ACTION';
      data: unknown;
      pendingApproval: boolean;
    }
  | {
      type: 'CLARIFICATION';
      question: string;
      reason: string;
    };

export const AssistantMessageState = Annotation.Root({
  userId: Annotation<number>(),

  message: Annotation<string>(),

  timezone: Annotation<string>(),

  limit: Annotation<number | undefined>(),

  intent: Annotation<AssistantIntent | null>({
    value: (_, update) => update,
    default: () => null,
  }),

  intentModel: Annotation<string>(),

  result: Annotation<AssistantMessageResult | null>({
    value: (_, update) => update,
    default: () => null,
  }),

  history: Annotation<ChatMessage[]>({
    value: (current, update) => [...current, ...update],
    default: () => [],
  }),

  // Messages exchanged during tool calling.
  toolMessages: Annotation<ChatMessage[]>({
    value: (current, update) => [...current, ...update],
    default: () => [],
  }),

  // Results returned by successfully executed tools.
  toolResults: Annotation<unknown[]>({
    value: (current, update) => [...current, ...update],
    default: () => [],
  }),

  // Write operations waiting for user approval.
  proposedActions: Annotation<ProposedToolAction[]>({
    value: (current, update) => [...current, ...update],
    default: () => [],
  }),

  pendingApproval: Annotation<boolean>({
    value: (_, update) => update,
    default: () => false,
  }),
});

export type AssistantMessageStateType =
  typeof AssistantMessageState.State;
