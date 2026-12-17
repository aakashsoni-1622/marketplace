import { Annotation } from '@langchain/langgraph';

import type { ChatMessage } from '../../providers/ai-provider.interface.js';
import type { AssistantIntent } from '../intent/intent.schemas.js';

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
});

export type AssistantMessageStateType =
  typeof AssistantMessageState.State;
